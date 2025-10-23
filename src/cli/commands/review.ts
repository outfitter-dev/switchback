import type { AdapterSummary, DetectionOptions } from '../../adapters/types';
import { detectAdapters } from '../../adapters/detector';
import { createEventTimeline } from '../../observability/events';
import type { EventTimeline } from '../../observability/events';
import type { ModeDefinition, ModeEnforcementOptions, ModeId } from '../../core/modes';
import { enforceMode, ModeViolationError, MODE_DEFINITIONS } from '../../core/modes';
import type { EvaluationRecord, ReducerId, ReducerResult } from '../../reducers';
import { runReducer } from '../../reducers';
import { toDisplayAdapterId } from '../utils/adapters';
import { toCanonicalMode, toDisplayMode, requiresDangerConfirmation } from '../utils/modes';
import { confirm } from '../utils/confirm';

export interface ReviewCommandOptions {
  mode?: ModeId | 'edit';
  agents?: string[];
  json?: boolean;
  probe?: DetectionOptions['probe'];
  timeline?: EventTimeline;
  adapters?: AdapterSummary[];
  modeOverrides?: ModeEnforcementOptions['override'];
  reduce?: ReducerId;
  reports?: ReducerId[];
  runId?: string;
}

export type ReviewEvaluation = EvaluationRecord;

export interface ReviewResult {
  adapters: AdapterSummary[];
  evaluations: ReviewEvaluation[];
  mode: ModeId;
  modeDisplay: string;
  modeDefinition: ModeDefinition;
  reducerResult?: ReducerResult;
  reducerResults?: ReducerResult[];
}

function selectAdapters(adapters: AdapterSummary[], agents?: string[]): AdapterSummary[] {
  if (!agents || agents.length === 0) return adapters;
  const agentSet = new Set(agents);
  return adapters.filter((adapter) => agentSet.has(adapter.id));
}

function logReviewSummary(result: ReviewResult): void {
  console.log(`Mode: ${result.modeDisplay}`);
  for (const evaluation of result.evaluations) {
    const status = evaluation.permitted ? 'allowed' : `blocked (${evaluation.reason ?? 'unknown'})`;
    console.log(`- ${toDisplayAdapterId(evaluation.adapter.id)}: ${status}`);
  }
  if (result.reducerResult) {
    console.log(`Reducer (${result.reducerResult.reducerId}): ${result.reducerResult.summary}`);
  }
  if (result.reducerResults && result.reducerResults.length > 1) {
    for (const report of result.reducerResults) {
      console.log(`Report (${report.reducerId}): ${report.summary}`);
    }
  }
}

export async function runReviewCommand(options: ReviewCommandOptions = {}): Promise<ReviewResult> {
  const mode = toCanonicalMode(options.mode ?? 'plan') ?? 'plan';

  // Require confirmation for apply mode unless explicitly bypassed
  if (requiresDangerConfirmation(mode) && typeof process !== 'undefined' && process.stdin?.isTTY) {
    const confirmed = await confirm(
      'WARNING: Edit mode will allow agents to write files and execute commands. Continue?',
      false
    );

    if (!confirmed) {
      throw new Error('Apply mode cancelled by user');
    }
  }

  const timeline =
    options.timeline ?? createEventTimeline({ runId: options.runId, writeToStdout: false });

  const adapters = options.adapters ?? (await detectAdapters({ probe: options.probe, timeline }));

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
          .join(', ');
        return { adapter, permitted: false, reason };
      }
      throw error;
    }
  });

  const result: ReviewResult = {
    adapters: selected,
    evaluations,
    mode,
    modeDisplay: toDisplayMode(mode),
    modeDefinition: {
      ...definition,
      ...overrideDefinition,
    },
  };

  const reportIds = options.reports ?? (options.reduce ? [options.reduce] : []);
  if (reportIds.length > 0) {
    const reducerResults: ReducerResult[] = [];
    for (const reportId of reportIds) {
      const startTime = Date.now();
      try {
        const reportResult = await runReducer(reportId, {
          adapters: selected,
          evaluations,
        });
        reducerResults.push(reportResult);
        const durationMs = Date.now() - startTime;
        await timeline.emit({
          type: 'reducerCompleted',
          reducerId: reportId,
          durationMs,
          result: reportResult,
        });
      } catch (error) {
        const durationMs = Date.now() - startTime;
        await timeline.emit({
          type: 'reducerFailed',
          reducerId: reportId,
          error: error instanceof Error ? error.message : String(error),
          durationMs,
        });
        throw error;
      }
    }
    if (reducerResults.length > 0) {
      result.reducerResults = reducerResults;
      result.reducerResult = reducerResults[0];
    }
  }

  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    logReviewSummary(result);
  }

  return result;
}
