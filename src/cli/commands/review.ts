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
import type { EvaluationRecord, ReducerId, ReducerResult } from "../../reducers";
import { runReducer } from "../../reducers";

export type ReviewCommandOptions = {
  mode?: ModeId;
  agents?: string[];
  json?: boolean;
  probe?: DetectionOptions["probe"];
  timeline?: EventTimeline;
  adapters?: AdapterSummary[];
  modeOverrides?: ModeEnforcementOptions["override"];
  reduce?: ReducerId;
  runId?: string;
};

export type ReviewEvaluation = EvaluationRecord;

export type ReviewResult = {
  adapters: AdapterSummary[];
  evaluations: ReviewEvaluation[];
  mode: ModeId;
  modeDefinition: ModeDefinition;
  reducerResult?: ReducerResult;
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
  console.log(`Mode: ${result.mode}`);
  for (const evaluation of result.evaluations) {
    const status = evaluation.permitted
      ? "allowed"
      : `blocked (${evaluation.reason ?? "unknown"})`;
    console.log(`- ${evaluation.adapter.id}: ${status}`);
  }
  if (result.reducerResult) {
    console.log(`Reducer (${result.reducerResult.reducerId}): ${result.reducerResult.summary}`);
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

  if (options.reduce) {
    const startTime = Date.now();
    try {
      result.reducerResult = await runReducer(options.reduce, {
        adapters: selected,
        evaluations,
      });
      const durationMs = Date.now() - startTime;

      await timeline.emit({
        type: "reducerCompleted",
        reducerId: options.reduce,
        durationMs,
        result: result.reducerResult,
      });
    } catch (error) {
      const durationMs = Date.now() - startTime;
      await timeline.emit({
        type: "reducerFailed",
        reducerId: options.reduce,
        error: error instanceof Error ? error.message : String(error),
        durationMs,
      });
      throw error;
    }
  }

  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    logReviewSummary(result);
  }

  return result;
}
