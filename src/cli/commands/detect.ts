import { detectAdapters } from "../../adapters/detector";
import type { AdapterSummary, DetectionOptions } from "../../adapters/types";
import type { EventTimeline } from "../../observability/events";
import { createEventTimeline } from "../../observability/events";

export type DetectCommandOptions = {
  json?: boolean;
  probe?: DetectionOptions["probe"];
  timeline?: EventTimeline;
  runId?: string;
};

const ADAPTER_COLUMN_WIDTH = 14;
const VERSION_COLUMN_WIDTH = 8;

function _formatAdapters(adapters: AdapterSummary[]): string {
  const header = "Adapter        Version   Intents";
  const lines = adapters.map((adapter) => {
    const intents = adapter.supportedIntents.join(", ");
    return `${adapter.id.padEnd(ADAPTER_COLUMN_WIDTH)} ${adapter.version.padEnd(VERSION_COLUMN_WIDTH)} ${intents}`;
  });
  return [header, ...lines].join("\n");
}

export async function runDetectCommand(
  options: DetectCommandOptions = {}
): Promise<AdapterSummary[]> {
  const timeline =
    options.timeline ??
    createEventTimeline({ runId: options.runId, writeToStdout: false });

  const adapters = await detectAdapters({ probe: options.probe, timeline });

  // Future: Add JSON/table output formatting here

  return adapters;
}
