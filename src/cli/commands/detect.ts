import type { AdapterSummary, DetectionOptions } from '../../adapters/types';
import { detectAdapters } from '../../adapters/detector';
import { createEventTimeline } from '../../observability/events';
import type { EventTimeline } from '../../observability/events';

export interface DetectCommandOptions {
  json?: boolean;
  probe?: DetectionOptions['probe'];
  timeline?: EventTimeline;
  runId?: string;
}

function formatAdapters(adapters: AdapterSummary[]): string {
  const header = 'Adapter        Version   Intents';
  const lines = adapters.map((adapter) => {
    const intents = adapter.supportedIntents.join(', ');
    return `${adapter.id.padEnd(14)} ${adapter.version.padEnd(8)} ${intents}`;
  });
  return [header, ...lines].join('\n');
}

export async function runDetectCommand(
  options: DetectCommandOptions = {}
): Promise<AdapterSummary[]> {
  const timeline =
    options.timeline ?? createEventTimeline({ runId: options.runId, writeToStdout: false });

  const adapters = await detectAdapters({ probe: options.probe, timeline });

  if (options.json) {
    console.log(JSON.stringify(adapters, null, 2));
  } else {
    console.log(formatAdapters(adapters));
  }

  return adapters;
}
