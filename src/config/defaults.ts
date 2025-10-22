import type { Config } from './schema';

/**
 * Default configuration values
 *
 * These values are used as the base layer before applying
 * global and project-specific configurations.
 */
export const DEFAULT_CONFIG: Config = {
  agents: {
    default: ['claude-code', 'codex'],
    concurrency: undefined,
  },
  modes: {},
  reduction: {
    enabled: false,
    defaultAgent: 'claude-code',
    defaultModel: 'claude-sonnet-4.5-haiku',
    defaultStrategy: 'consolidate',
  },
  safety: {
    preferPatches: true,
    cleanupWorktrees: true,
  },
  output: {
    format: 'text',
    colors: true,
    timestamps: true,
  },
  intents: {},
};
