import { describe, expect, it } from "vitest";

import type {
  AdapterCapabilities,
  AdapterSummary,
} from "../../../src/adapters/types";
import {
  enforceMode,
  getModeDefinition,
  ModeViolationError,
} from "../../../src/core/modes/permissions";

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
    git: true,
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

type AdapterOverrides = Omit<
  Partial<AdapterSummary>,
  "capabilities" | "outputSchemas"
> & {
  capabilities?: Partial<AdapterCapabilities>;
  outputSchemas?: Partial<AdapterSummary["outputSchemas"]>;
};

function cloneAdapter(overrides: AdapterOverrides = {}): AdapterSummary {
  return {
    ...baseAdapter,
    ...overrides,
    capabilities: {
      ...baseAdapter.capabilities,
      ...(overrides?.capabilities ?? {}),
    },
    outputSchemas: {
      ...baseAdapter.outputSchemas,
      ...(overrides?.outputSchemas ?? {}),
    },
  };
}

describe("mode permissions", () => {
  it("allows adapters that satisfy required capabilities", () => {
    const result = enforceMode(cloneAdapter(), "plan");
    expect(result.mode).toBe("plan");
    expect(result.capabilities.execute).toBe(true);
  });

  it("throws when required capability is missing", () => {
    const adapter = cloneAdapter({
      capabilities: { write: false },
    });

    expect(() => enforceMode(adapter, "apply")).toThrowError(
      ModeViolationError
    );
  });

  it("reports violations with details", () => {
    const adapter = cloneAdapter({
      capabilities: { network: false },
    });

    try {
      enforceMode(adapter, "research");
      expect.unreachable("should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(ModeViolationError);
      const violations = (error as ModeViolationError).violations;
      expect(violations.length).toBeGreaterThan(0);
      const violation = violations[0];
      if (violation) {
        expect(violation.capability).toBe("network");
        expect(violation.type).toBe("missing");
      }
    }
  });

  it("supports overriding mode requirements", () => {
    const adapter = cloneAdapter({
      capabilities: { git: false },
    });

    expect(() =>
      enforceMode(adapter, "apply", {
        override: {
          apply: {
            requires: { git: true },
          },
        },
      })
    ).toThrowError(ModeViolationError);

    const definition = getModeDefinition("apply", {
      override: {
        apply: {
          requires: { git: true },
        },
      },
    });

    expect(definition.requires?.git).toBe(true);
  });
});
