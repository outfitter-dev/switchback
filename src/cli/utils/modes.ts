import type { ModeId } from '../../core/modes';

export type CliMode = ModeId | 'edit';

export function toCanonicalMode(mode?: string | null): ModeId | undefined {
  if (!mode) return undefined;
  const normalized = mode.toLowerCase();
  switch (normalized) {
    case 'edit':
      return 'apply';
    case 'read':
    case 'ask':
    case 'plan':
    case 'apply':
    case 'research':
      return normalized as ModeId;
    default:
      return mode as ModeId;
  }
}

export function toDisplayMode(mode: ModeId): string {
  return mode === 'apply' ? 'edit' : mode;
}

export function requiresDangerConfirmation(mode: ModeId): boolean {
  return mode === 'apply';
}
