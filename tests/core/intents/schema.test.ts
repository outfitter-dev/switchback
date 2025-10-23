import { describe, expect, it } from "vitest";

import {
  GenericIntentResultSchema,
  intentRegistry,
  listIntentIds,
  ReviewIntentOutputSchema,
} from "../../../src/core/intents/schema";

describe("intent schemas", () => {
  it("validates a well-formed review result", () => {
    const sample = {
      schemaVersion: "1.0.0",
      summary: "No critical issues found.",
      findings: [
        {
          severity: "medium",
          file: "src/app.ts",
          line: 42,
          message: "Consider extracting helper for readability.",
        },
      ],
      files: ["src/app.ts"],
    };

    expect(() => ReviewIntentOutputSchema.parse(sample)).not.toThrow();
  });

  it("rejects invalid severity values", () => {
    const invalid = {
      schemaVersion: "1.0.0",
      summary: "Found issues",
      findings: [
        {
          severity: "blocker",
          file: "src/app.ts",
          message: "Invalid severity should fail.",
        },
      ],
      files: ["src/app.ts"],
    };

    const result = ReviewIntentOutputSchema.safeParse(invalid);

    expect(result.success).toBe(false);
  });

  it("exposes all expected intent identifiers", () => {
    expect(listIntentIds()).toEqual([
      "review",
      "refactor",
      "question",
      "analyze",
      "fix",
    ]);
  });

  it("provides a generic fallback schema for adapters without support", () => {
    const fallback = {
      schemaVersion: "1.0.0",
      agent: "example-agent",
      timestamp: Date.now(),
      status: "success" as const,
      data: { raw: { value: 1 } },
    };

    expect(() => GenericIntentResultSchema.parse(fallback)).not.toThrow();
  });

  it("exposes intent definitions through the registry", () => {
    const reviewIntent = intentRegistry.review;

    expect(reviewIntent.id).toBe("review");
    expect(reviewIntent.description).toContain("Code review");
    expect(
      reviewIntent.input.safeParse({
        schemaVersion: "1.0.0",
        baseRevision: "main",
        targetRevision: "feature/login",
      }).success
    ).toBe(true);
  });
});
