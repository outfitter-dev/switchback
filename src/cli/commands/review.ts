import type { AdapterSummary, DetectionOptions } from '../../adapters/types';
import { detectAdapters } from '../../adapters/detector';
import { createEventTimeline } from '../../observability/events';
import type { EventTimeline } from '../../observability/events';
import type { ModeDefinition, ModeEnforcementOptions, ModeId } from '../../core/modes';
import { enforceMode, ModeViolationError, MODE_DEFINITIONS } from '../../core/modes';

export interface ReviewCommandOptions {
  mode?: ModeId;
  agents?: string[];
  json?: boolean;
  probe?: DetectionOptions['probe'];
  timeline?: EventTimeline;
  adapters?: AdapterSummary[];
  modeOverrides?: ModeEnforcementOptions['override'];
  runId?: string;
}

export interface ReviewEvaluation {
  adapter: AdapterSummary;
  permitted: boolean;
  reason?: string;
}

export interface ReviewResult {
  adapters: AdapterSummary[];
  evaluations: ReviewEvaluation[];
  mode: ModeId;
  modeDefinition: ModeDefinition;
}

function selectAdapters(adapters: AdapterSummary[], agents?: string[]): AdapterSummary[] {
  if (!agents || agents.length === 0) return adapters;
  const agentSet = new Set(agents);
  return adapters.filter((adapter) => agentSet.has(adapter.id));
}

function logReviewSummary(result: ReviewResult): void {
  console.log(`Mode: ${result.mode}`);
  for (const evaluation of result.evaluations) {
    const status = evaluation.permitted ? 'allowed' : `blocked (${evaluation.reason ?? 'unknown'})`;
    console.log(`- ${evaluation.adapter.id}: ${status}`);
  }
}

export async function runReviewCommand(options: ReviewCommandOptions = {}): Promise<ReviewResult> {
  const mode = options.mode ?? 'plan';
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
    modeDefinition: {
      ...definition,
      ...overrideDefinition,
    },
  };

  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    logReviewSummary(result);
  }

  return result;
}
