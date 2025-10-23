import type { ModeId } from '../../core/modes';
import type { CliMode } from '../utils/modes';

export interface PresetDefinition {
  readonly name?: string;
  readonly description?: string;
  readonly prompt?: string;
  readonly mode?: CliMode;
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
