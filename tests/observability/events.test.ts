import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { createEventTimeline } from "../../src/observability/events";

function createTempDir(): Promise<string> {
  return mkdtemp(join(tmpdir(), "sb-events-"));
}

describe("event timeline", () => {
  it("normalizes timestamp and run id", async () => {
    const timeline = createEventTimeline({ runId: "run-123" });
    const listener = vi.fn();
    timeline.subscribe(listener);

    await timeline.emit({ type: "detectionStarted" });

    const events = timeline.getEvents();
    expect(events).toHaveLength(1);
    const event = events[0];
    if (event) {
      expect(event.runId).toBe("run-123");
      expect(typeof event.timestamp).toBe("number");
    }
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("persists events to ndjson when configured", async () => {
    const dir = await createTempDir();
    const file = join(dir, "events.ndjson");
    const timeline = createEventTimeline({ ndjsonPath: file });

    await timeline.emit({
      type: "detectionCompleted",
      adapters: [
        { id: "claude-code", version: "2.1.5", capabilities: { read: true } },
      ],
    });

    const contents = await readFile(file, "utf8");
    const lines = contents.trim().split("\n");
    expect(lines.length).toBeGreaterThan(0);
    const firstLine = lines[0];
    if (firstLine) {
      const stored = JSON.parse(firstLine) as { type: string };
      expect(stored.type).toBe("detectionCompleted");
    }
  });

  it("invokes sqlite writer when provided", async () => {
    const writer = vi.fn();
    const timeline = createEventTimeline({ sqliteWriter: writer });

    await timeline.emit({ type: "runFailed", error: "boom" });

    expect(writer).toHaveBeenCalledTimes(1);
    const emitted = writer.mock.calls[0]?.[0];
    expect(emitted?.type).toBe("runFailed");
  });
});
