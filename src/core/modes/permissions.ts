import type { AdapterSummary } from '../../adapters/types';
import { MODE_DEFINITIONS } from './definitions';
import type {
  ModeEnforcementOptions,
  ModeEnforcementResult,
  ModeDefinition,
  ModeId,
  ModeViolation,
} from './types';
import { ModeViolationError } from './types';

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
      const key = capability as keyof typeof capabilities;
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
      const key = capability as keyof typeof capabilities;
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

export type {
  ModeId,
  ModeDefinition,
  ModeEnforcementOptions,
  ModeEnforcementResult,
  ModeViolation,
} from './types';
export { ModeViolationError } from './types';
