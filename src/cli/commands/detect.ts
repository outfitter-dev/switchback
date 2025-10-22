import chalk from "chalk";
import ora from "ora";

import type { AdapterSummary, DetectionOptions } from "../../adapters/types";
import { detectAdapters } from "../../adapters/detector";
import { createEventTimeline } from "../../observability/events";
import type { EventTimeline } from "../../observability/events";
import { toDisplayAdapterId } from "../utils/adapters";

export type DetectCommandOptions = {
  json?: boolean;
  probe?: DetectionOptions["probe"];
  timeline?: EventTimeline;
  runId?: string;
  showSpinner?: boolean;
};

function formatAdapters(adapters: AdapterSummary[]): string {
  if (adapters.length === 0) {
    return chalk.dim("No adapters detected");
  }

  return adapters
    .map((adapter) => {
      const name = chalk.bold(toDisplayAdapterId(adapter.id));
      const versionLabel =
        adapter.version && adapter.version !== "unknown"
          ? chalk.dim(`v${adapter.version}`)
          : chalk.dim("v?");
      return `${name} ${versionLabel}`;
    })
    .join("\n");
}

export async function runDetectCommand(
  options: DetectCommandOptions = {}
): Promise<AdapterSummary[]> {
  const timeline =
    options.timeline ??
    createEventTimeline({ runId: options.runId, writeToStdout: false });

  const enableSpinner = Boolean(
    (options.showSpinner ?? true) && process.stdout.isTTY && !options.json
  );

  let spinner = enableSpinner ? ora("Detecting adapters…").start() : null;
  const unsubscribe = enableSpinner
    ? timeline.subscribe((event) => {
        if (!spinner) {
          return;
        }
        if (event.type === "adapterStarted") {
          spinner.text = `Detecting ${chalk.bold(toDisplayAdapterId(event.adapterId))}…`;
        } else if (event.type === "adapterCompleted") {
          spinner.text = `Detected ${chalk.bold(toDisplayAdapterId(event.adapterId))}`;
        }
      })
    : undefined;

  let adapters: AdapterSummary[] = [];

  try {
    adapters = await detectAdapters({ probe: options.probe, timeline });
    if (spinner) {
      spinner.succeed(`Detected ${adapters.length} adapter${adapters.length === 1 ? "" : "s"}`);
      spinner = null;
    }
  } catch (error) {
    if (spinner) {
      spinner.fail("Adapter detection failed");
      spinner = null;
    }
    if (unsubscribe) {
      unsubscribe();
    }
    throw error;
  }

  if (unsubscribe) {
    unsubscribe();
  }

  if (options.json) {
    console.log(JSON.stringify(adapters, null, 2));
  } else {
    console.log(formatAdapters(adapters));
  }

  return adapters;
}
