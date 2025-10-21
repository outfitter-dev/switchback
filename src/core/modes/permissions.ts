import type { AdapterCapabilities, AdapterSummary } from '../../adapters/types';

export type ModeId = 'read' | 'ask' | 'plan' | 'apply' | 'research';

type CapabilityKey = keyof AdapterCapabilities;

export interface ModeDefinition {
  requires?: Partial<Record<CapabilityKey, boolean>>;
  forbids?: Partial<Record<CapabilityKey, boolean>>;
}

export interface ModeEnforcementOptions {
  override?: Partial<Record<ModeId, ModeDefinition>>;
}

export interface ModeViolation {
  capability: CapabilityKey;
  expected: boolean;
  actual: boolean;
  type: 'missing' | 'forbidden';
}

export class ModeViolationError extends Error {
  constructor(
    public readonly mode: ModeId,
    public readonly adapter: AdapterSummary,
    public readonly violations: ModeViolation[]
  ) {
    const parts = violations
      .map((violation) => `${violation.capability} (${violation.type})`)
      .join(', ');
    super(`Adapter ${adapter.id} cannot run in mode "${mode}": ${parts}`);
  }
}

export interface ModeEnforcementResult {
  adapter: AdapterSummary;
  mode: ModeId;
  capabilities: AdapterCapabilities;
}

const MODE_DEFINITIONS: Record<ModeId, ModeDefinition> = {
  read: {
    requires: {
      read: true,
    },
  },
  ask: {
    requires: {
      read: true,
    },
  },
  plan: {
    requires: {
      read: true,
      execute: true,
    },
  },
  apply: {
    requires: {
      execute: true,
      write: true,
    },
  },
  research: {
    requires: {
      execute: true,
      write: true,
      network: true,
    },
  },
};

function mergeDefinitions(base: ModeDefinition, override?: ModeDefinition): ModeDefinition {
  if (!override) return base;
  return {
    requires: { ...base.requires, ...override.requires },
    forbids: { ...base.forbids, ...override.forbids },
  };
}

function evaluateDefinition(adapter: AdapterSummary, definition: ModeDefinition): ModeViolation[] {
  const violations: ModeViolation[] = [];
  const { capabilities } = adapter;

  if (definition.requires) {
    for (const [capability, expected] of Object.entries(definition.requires)) {
      if (expected === undefined) continue;
      const key = capability as CapabilityKey;
      const actual = capabilities[key];
      if (expected === true && actual !== true) {
        violations.push({
          capability: key,
          expected,
          actual: !!actual,
          type: 'missing',
        });
      }
      if (expected === false && actual !== false) {
        violations.push({
          capability: key,
          expected,
          actual: !!actual,
          type: 'forbidden',
        });
      }
    }
  }

  if (definition.forbids) {
    for (const [capability, forbidden] of Object.entries(definition.forbids)) {
      if (forbidden === undefined) continue;
      const key = capability as CapabilityKey;
      const actual = capabilities[key];
      if (forbidden === true && actual === true) {
        violations.push({
          capability: key,
          expected: false,
          actual: true,
          type: 'forbidden',
        });
      }
      if (forbidden === false && actual === false) {
        violations.push({
          capability: key,
          expected: true,
          actual: false,
          type: 'missing',
        });
      }
    }
  }

  return violations;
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
