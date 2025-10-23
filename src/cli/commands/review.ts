import { detectAdapters } from "../../adapters/detector";
import type { AdapterSummary, DetectionOptions } from "../../adapters/types";
import type {
  ModeDefinition,
  ModeEnforcementOptions,
  ModeId,
} from "../../core/modes";
import {
  enforceMode,
  MODE_DEFINITIONS,
  ModeViolationError,
} from "../../core/modes";
import type { EventTimeline } from "../../observability/events";
import { createEventTimeline } from "../../observability/events";

export type ReviewCommandOptions = {
  mode?: ModeId;
  agents?: string[];
  json?: boolean;
  probe?: DetectionOptions["probe"];
  timeline?: EventTimeline;
  adapters?: AdapterSummary[];
  modeOverrides?: ModeEnforcementOptions["override"];
  runId?: string;
};

export type ReviewEvaluation = {
  adapter: AdapterSummary;
  permitted: boolean;
  reason?: string;
};

export type ReviewResult = {
  adapters: AdapterSummary[];
  evaluations: ReviewEvaluation[];
  mode: ModeId;
  modeDefinition: ModeDefinition;
};

function selectAdapters(
  adapters: AdapterSummary[],
  agents?: string[]
): AdapterSummary[] {
  if (!agents || agents.length === 0) {
    return adapters;
  }
  const agentSet = new Set(agents);
  return adapters.filter((adapter) => agentSet.has(adapter.id));
}

function logReviewSummary(result: ReviewResult): void {
  for (const evaluation of result.evaluations) {
    const _status = evaluation.permitted
      ? "allowed"
      : `blocked (${evaluation.reason ?? "unknown"})`;
  }
}

export async function runReviewCommand(
  options: ReviewCommandOptions = {}
): Promise<ReviewResult> {
  const mode = options.mode ?? "plan";
  const timeline =
    options.timeline ??
    createEventTimeline({ runId: options.runId, writeToStdout: false });

  const adapters =
    options.adapters ??
    (await detectAdapters({ probe: options.probe, timeline }));

  const selected = selectAdapters(adapters, options.agents);

  const definition = MODE_DEFINITIONS[mode];
  const overrideDefinition = options.modeOverrides?.[mode];

  const evaluations: ReviewEvaluation[] = selected.map((adapter) => {
    try {
      enforceMode(adapter, mode, { override: options.modeOverrides });
      return { adapter, permitted: true };
    } catch (error) {
      if (error instanceof ModeViolationError) {
        const reason = error.violations
          .map((violation) => `${violation.capability} ${violation.type}`)
          .join(", ");
        return { adapter, permitted: false, reason };
      }
      throw error;
    }
  });

  const result: ReviewResult = {
    adapters: selected,
    evaluations,
    mode,
    modeDefinition: {
      ...definition,
      ...overrideDefinition,
    },
  };

  if (options.json) {
    // Future: Add JSON output formatting here
  } else {
    logReviewSummary(result);
  }

  return result;
}
