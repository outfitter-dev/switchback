import { describe, expect, it } from "vitest";

import type { AdapterId, AdapterSummary } from "../../src/adapters/types";
import type { EvaluationRecord, ReducerResult } from "../../src/reducers";
import { summaryReducer } from "../../src/reducers/summary";

function adapter(id: AdapterId, write = true): AdapterSummary {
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
  id: AdapterId,
  permitted: boolean,
  reason?: string
): EvaluationRecord {
  return { adapter: adapter(id, permitted), permitted, reason };
}

describe("summaryReducer", () => {
  it("produces a narrative summary of evaluations", () => {
    const evaluations = [
      evaluation("claude-code" as AdapterId, true),
      evaluation("amp" as AdapterId, false, "write missing"),
    ];

    const outcome = summaryReducer({
      evaluations,
      adapters: evaluations.map((record) => record.adapter),
    });

    expect(outcome).not.toBeInstanceOf(Promise);
    const result = outcome as ReducerResult;

    expect(result.summary).toContain("Allowed: claude-code");
    expect(result.summary).toContain("Blocked: amp (write missing)");
  });
});
