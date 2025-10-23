import type { AdapterSummary } from "../../adapters/types";
import { MODE_DEFINITIONS } from "./definitions";
import type {
  ModeDefinition,
  ModeEnforcementOptions,
  ModeEnforcementResult,
  ModeId,
  ModeViolation,
} from "./types";
import { ModeViolationError } from "./types";

function mergeDefinitions(
  base: ModeDefinition,
  override?: ModeDefinition
): ModeDefinition {
  if (!override) {
    return base;
  }
  return {
    requires: { ...base.requires, ...override.requires },
    forbids: { ...base.forbids, ...override.forbids },
  };
}

function checkRequirement(
  capability: string,
  expected: boolean,
  actual: boolean
): ModeViolation | null {
  const key = capability as keyof AdapterSummary["capabilities"];
  if (expected === true && actual !== true) {
    return {
      capability: key,
      expected,
      actual: !!actual,
      type: "missing",
    };
  }
  if (expected === false && actual !== false) {
    return {
      capability: key,
      expected,
      actual: !!actual,
      type: "forbidden",
    };
  }
  return null;
}

function checkForbidden(
  capability: string,
  forbidden: boolean,
  actual: boolean
): ModeViolation | null {
  const key = capability as keyof AdapterSummary["capabilities"];
  if (forbidden === true && actual === true) {
    return {
      capability: key,
      expected: false,
      actual: true,
      type: "forbidden",
    };
  }
  if (forbidden === false && actual === false) {
    return {
      capability: key,
      expected: true,
      actual: false,
      type: "missing",
    };
  }
  return null;
}

function evaluateRequirements(
  capabilities: AdapterSummary["capabilities"],
  requires: ModeDefinition["requires"]
): ModeViolation[] {
  if (!requires) {
    return [];
  }

  const violations: ModeViolation[] = [];
  for (const [capability, expected] of Object.entries(requires)) {
    if (expected === undefined) {
      continue;
    }
    const key = capability as keyof typeof capabilities;
    const actual = capabilities[key];
    const violation = checkRequirement(capability, expected, actual);
    if (violation) {
      violations.push(violation);
    }
  }
  return violations;
}

function evaluateForbids(
  capabilities: AdapterSummary["capabilities"],
  forbids: ModeDefinition["forbids"]
): ModeViolation[] {
  if (!forbids) {
    return [];
  }

  const violations: ModeViolation[] = [];
  for (const [capability, forbidden] of Object.entries(forbids)) {
    if (forbidden === undefined) {
      continue;
    }
    const key = capability as keyof typeof capabilities;
    const actual = capabilities[key];
    const violation = checkForbidden(capability, forbidden, actual);
    if (violation) {
      violations.push(violation);
    }
  }
  return violations;
}

function evaluateDefinition(
  adapter: AdapterSummary,
  definition: ModeDefinition
): ModeViolation[] {
  const { capabilities } = adapter;
  return [
    ...evaluateRequirements(capabilities, definition.requires),
    ...evaluateForbids(capabilities, definition.forbids),
  ];
}

export function enforceMode(
  adapter: AdapterSummary,
  mode: ModeId,
  options: ModeEnforcementOptions = {}
): ModeEnforcementResult {
  const baseDefinition = MODE_DEFINITIONS[mode];
  const definition = mergeDefinitions(baseDefinition, options.override?.[mode]);
  const violations = evaluateDefinition(adapter, definition);

  if (violations.length > 0) {
    throw new ModeViolationError(mode, adapter, violations);
  }

  return {
    adapter,
    mode,
    capabilities: adapter.capabilities,
  };
}

export function getModeDefinition(
  mode: ModeId,
  options: ModeEnforcementOptions = {}
): ModeDefinition {
  return mergeDefinitions(MODE_DEFINITIONS[mode], options.override?.[mode]);
}

export type {
  ModeDefinition,
  ModeEnforcementOptions,
  ModeEnforcementResult,
  ModeId,
  ModeViolation,
} from "./types";
export { ModeViolationError } from "./types";
