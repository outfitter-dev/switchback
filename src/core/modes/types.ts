import type { AdapterSummary } from '../../adapters/types';

export type ModeId = 'read' | 'ask' | 'plan' | 'apply' | 'research';

type CapabilityKey = keyof AdapterSummary['capabilities'];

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
  capabilities: AdapterSummary['capabilities'];
}
