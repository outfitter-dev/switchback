import { describe, expect, it } from "vitest";

import type { AdapterId, AdapterSummary } from "../../src/adapters/types";
import type { EvaluationRecord, ReducerResult } from "../../src/reducers";
import { consolidateReducer } from "../../src/reducers/consolidate";

function buildAdapter(id: AdapterId, write = true): AdapterSummary {
  return {
    id,
    name: id,
    binary: `/usr/bin/${id}`,
    version: "1.0.0",
    capabilities: {
      jsonOutput: true,
      streaming: false,
      stdin: false,
      session: false,
      network: false,
      read: true,
      grep: true,
      execute: true,
      write,
      git: false,
    },
    supportedIntents: ["review"],
    schemaVersion: "1.0.0",
    outputSchemas: {
      review: { schemaVersion: "1.0.0", fields: ["summary"] },
      refactor: undefined,
      question: undefined,
      analyze: undefined,
      fix: undefined,
    },
    flags: {},
    detectedAt: Date.now(),
  };
}

function evaluation(
  adapter: AdapterSummary,
  permitted: boolean,
  reason?: string
): EvaluationRecord {
  return { adapter, permitted, reason };
}

describe("consolidateReducer", () => {
  it("summarizes allowed vs blocked adapters", () => {
    const claude = buildAdapter("claude-code" as AdapterId);
    const amp = buildAdapter("amp" as AdapterId, false);
    const adapters = [claude, amp];
    const evaluations: EvaluationRecord[] = [
      evaluation(claude, true),
      evaluation(amp, false, "write missing"),
    ];

    const outcome = consolidateReducer({ evaluations, adapters });

    expect(outcome).not.toBeInstanceOf(Promise);
    const result = outcome as ReducerResult;

    expect(result.reducerId).toBe("consolidate");
    expect(result.summary).toContain("Allowed 1 adapters");
    expect(result.details).toMatchObject({
      allowed: ["claude-code"],
      blocked: [{ id: "amp", reason: "write missing" }],
    });
  });
});
