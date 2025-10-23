import type { AdapterSummary } from "../../adapters/types";

export type ModeId = "read" | "ask" | "plan" | "apply" | "research";

type CapabilityKey = keyof AdapterSummary["capabilities"];

export type ModeDefinition = {
  requires?: Partial<Record<CapabilityKey, boolean>>;
  forbids?: Partial<Record<CapabilityKey, boolean>>;
};

export type ModeEnforcementOptions = {
  override?: Partial<Record<ModeId, ModeDefinition>>;
};

export type ModeViolation = {
  capability: CapabilityKey;
  expected: boolean;
  actual: boolean;
  type: "missing" | "forbidden";
};

export class ModeViolationError extends Error {
  readonly mode: ModeId;
  readonly adapter: AdapterSummary;
  readonly violations: ModeViolation[];

  constructor(
    mode: ModeId,
    adapter: AdapterSummary,
    violations: ModeViolation[]
  ) {
    const parts = violations
      .map((violation) => `${violation.capability} (${violation.type})`)
      .join(", ");
    super(`Adapter ${adapter.id} cannot run in mode "${mode}": ${parts}`);
    this.mode = mode;
    this.adapter = adapter;
    this.violations = violations;
  }
}

export type ModeEnforcementResult = {
  adapter: AdapterSummary;
  mode: ModeId;
  capabilities: AdapterSummary["capabilities"];
};
