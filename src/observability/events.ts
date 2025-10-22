import { appendFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

import { z } from "zod";

const BaseEventSchema = z.object({
  type: z.string(),
  timestamp: z.number().optional(),
  runId: z.string().optional(),
});

const DetectionStartedEventSchema = BaseEventSchema.extend({
  type: z.literal("detectionStarted"),
});

const DetectionCompletedEventSchema = BaseEventSchema.extend({
  type: z.literal("detectionCompleted"),
  adapters: z.array(
    z.object({
      id: z.string(),
      version: z.string(),
      capabilities: z.record(z.string(), z.unknown()).optional(),
    })
  ),
});

const AdapterStartedEventSchema = BaseEventSchema.extend({
  type: z.literal("adapterStarted"),
  adapterId: z.string(),
  intent: z.string().optional(),
});

const AdapterCompletedEventSchema = BaseEventSchema.extend({
  type: z.literal("adapterCompleted"),
  adapterId: z.string(),
  intent: z.string().optional(),
  success: z.boolean(),
  durationMs: z.number().optional(),
  output: z.unknown().optional(),
});

const ReducerCompletedEventSchema = BaseEventSchema.extend({
  type: z.literal("reducerCompleted"),
  reducerId: z.string(),
  durationMs: z.number(),
  result: z.unknown(), // Contains the full ReducerResult object
});

const ReducerFailedEventSchema = BaseEventSchema.extend({
  type: z.literal("reducerFailed"),
  reducerId: z.string(),
  error: z.string(),
  durationMs: z.number().optional(),
});

const RunFailedEventSchema = BaseEventSchema.extend({
  type: z.literal("runFailed"),
  error: z.string(),
});

const PatchGeneratedEventSchema = BaseEventSchema.extend({
  type: z.literal("patchGenerated"),
  base: z.string(),
  head: z.string(),
  fileCount: z.number(),
  sizeBytes: z.number(),
});

const PatchReadyEventSchema = BaseEventSchema.extend({
  type: z.literal("patchReady"),
  path: z.string(),
  base: z.string(),
  head: z.string(),
  fileCount: z.number(),
});

export const EventSchema = z.discriminatedUnion("type", [
  DetectionStartedEventSchema,
  DetectionCompletedEventSchema,
  AdapterStartedEventSchema,
  AdapterCompletedEventSchema,
  ReducerCompletedEventSchema,
  ReducerFailedEventSchema,
  RunFailedEventSchema,
  PatchGeneratedEventSchema,
  PatchReadyEventSchema,
]);

export type SwitchbackEvent = z.infer<typeof EventSchema>;

export type EventListener = (event: SwitchbackEvent) => void | Promise<void>;

export type EventTimelineConfig = {
  runId?: string;
  writeToStdout?: boolean;
  ndjsonPath?: string;
  sqliteWriter?: (event: SwitchbackEvent) => Promise<void> | void;
};

export type EventTimeline = {
  emit(
    event: SwitchbackEvent | Omit<SwitchbackEvent, "timestamp">
  ): Promise<void>;
  subscribe(listener: EventListener): () => void;
  getEvents(): SwitchbackEvent[];
};

async function ensureDirectory(path: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
}

async function appendNdjson(path: string, payload: unknown): Promise<void> {
  await ensureDirectory(path);
  await appendFile(path, `${JSON.stringify(payload)}\n`, { encoding: "utf8" });
}

function normalizeEvent(
  event: SwitchbackEvent | Omit<SwitchbackEvent, "timestamp">,
  runId?: string
): SwitchbackEvent {
  const withTimestamp = {
    ...event,
    timestamp:
      "timestamp" in event && event.timestamp !== undefined
        ? event.timestamp
        : Date.now(),
    runId: event.runId ?? runId,
  };
  return EventSchema.parse(withTimestamp);
}

export function createEventTimeline(
  config: EventTimelineConfig = {}
): EventTimeline {
  const listeners = new Set<EventListener>();
  const events: SwitchbackEvent[] = [];

  async function emit(
    rawEvent: SwitchbackEvent | Omit<SwitchbackEvent, "timestamp">
  ): Promise<void> {
    const event = normalizeEvent(rawEvent, config.runId);
    events.push(event);

    if (
      config.writeToStdout &&
      typeof process !== "undefined" &&
      process.stdout
    ) {
      process.stdout.write(`${JSON.stringify(event)}\n`);
    }

    if (config.ndjsonPath) {
      await appendNdjson(config.ndjsonPath, event);
    }

    if (config.sqliteWriter) {
      await config.sqliteWriter(event);
    }

    for (const listener of listeners) {
      await listener(event);
    }
  }

  function subscribe(listener: EventListener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function getEvents(): SwitchbackEvent[] {
    return [...events];
  }

  return {
    emit,
    subscribe,
    getEvents,
  };
}
