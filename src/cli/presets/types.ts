import type { ModeId } from '../../core/modes';

export interface PresetDefinition {
  readonly name?: string;
  readonly description?: string;
  readonly prompt?: string;
  readonly mode?: ModeId;
  readonly agents?: string[];
  readonly reports?: string[];
}

export interface ResolvedPreset {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly prompt: string;
  readonly mode: ModeId;
  readonly agents: string[];
  readonly reports: string[];
}
