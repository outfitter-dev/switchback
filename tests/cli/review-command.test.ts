import { describe, expect, it, vi } from "vitest";

import type { AdapterSummary } from "../../src/adapters/types";
import { runReviewCommand } from "../../src/cli/commands/review";
import { createEventTimeline } from "../../src/observability/events";

const baseAdapter: AdapterSummary = {
  id: "claude-code",
  name: "Claude Code",
  binary: "/usr/local/bin/claude-code",
  version: "2.1.5",
  capabilities: {
    jsonOutput: true,
    streaming: true,
    stdin: true,
    session: false,
    network: true,
    read: true,
    grep: true,
    execute: true,
    write: true,
    git: false,
  },
  supportedIntents: ["review", "question"],
  schemaVersion: "1.0.0",
  outputSchemas: {
    review: { schemaVersion: "1.0.0", fields: ["summary"] },
    question: { schemaVersion: "1.0.0", fields: ["answer"] },
    refactor: undefined,
    analyze: undefined,
    fix: undefined,
  },
  flags: {},
  detectedAt: Date.now(),
};

describe("runReviewCommand", () => {
  it("evaluates adapters against the chosen mode", async () => {
    const timeline = createEventTimeline();
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {
      // Mock implementation
    });

    const result = await runReviewCommand({
      adapters: [baseAdapter],
      mode: "plan",
      timeline,
    });

    expect(result.evaluations[0]?.permitted).toBe(true);
    expect(logSpy).toHaveBeenCalled();
    logSpy.mockRestore();
  });

  it("reports violations when mode requirements fail", async () => {
    const timeline = createEventTimeline();
    const adapter: AdapterSummary = {
      ...baseAdapter,
      id: "amp",
      capabilities: {
        ...baseAdapter.capabilities,
        write: false,
      },
    };

    const result = await runReviewCommand({
      adapters: [adapter],
      mode: "apply",
      timeline,
      json: true,
    });

    expect(result.evaluations[0]?.permitted).toBe(false);
    expect(result.evaluations[0]?.reason).toContain("write");
  });
});
