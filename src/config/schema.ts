import { z } from 'zod';
import type { ModeId } from '../core/modes/types';
import type { ReducerId } from '../reducers/types';
import type { AdapterId } from '../adapters/types';

/**
 * Schema for agent configuration
 */
export const AgentsConfigSchema = z
  .object({
    default: z.array(z.string()).default(['claude-code', 'codex']),
    concurrency: z.record(z.string(), z.number().int().positive()).optional(),
  })
  .default({
    default: ['claude-code', 'codex'],
  });

/**
 * Schema for mode configuration
 */
export const ModeConfigSchema = z.object({
  requires: z.record(z.string(), z.boolean()).optional(),
  forbids: z.record(z.string(), z.boolean()).optional(),
});

/**
 * Schema for reduction configuration
 */
export const ReductionConfigSchema = z
  .object({
    enabled: z.boolean().default(false),
    defaultAgent: z.string().default('claude-code'),
    defaultModel: z.string().default('claude-sonnet-4.5-haiku'),
    defaultStrategy: z.enum(['consolidate', 'summary']).default('consolidate'),
  })
  .default({
    enabled: false,
    defaultAgent: 'claude-code',
    defaultModel: 'claude-sonnet-4.5-haiku',
    defaultStrategy: 'consolidate',
  });

/**
 * Schema for safety configuration
 */
export const SafetyConfigSchema = z
  .object({
    preferPatches: z.boolean().default(true),
    cleanupWorktrees: z.boolean().default(true),
  })
  .default({
    preferPatches: true,
    cleanupWorktrees: true,
  });

/**
 * Schema for output configuration
 */
export const OutputConfigSchema = z
  .object({
    format: z.enum(['text', 'json']).default('text'),
    colors: z.boolean().default(true),
    timestamps: z.boolean().default(true),
  })
  .default({
    format: 'text',
    colors: true,
    timestamps: true,
  });

/**
 * Schema for intent-specific configuration
 */
export const IntentConfigSchema = z.object({
  mode: z.enum(['read', 'ask', 'plan', 'apply', 'research']).optional(),
  defaultAgents: z.array(z.string()).optional(),
});

/**
 * Main configuration schema
 */
export const ConfigSchema = z.object({
  agents: AgentsConfigSchema,
  modes: z.record(z.string(), ModeConfigSchema).default({}),
  reduction: ReductionConfigSchema,
  safety: SafetyConfigSchema,
  output: OutputConfigSchema,
  intents: z.record(z.string(), IntentConfigSchema).default({}),
});

/**
 * TypeScript type inferred from schema
 */
export type Config = z.infer<typeof ConfigSchema>;

/**
 * Agents configuration type
 */
export type AgentsConfig = z.infer<typeof AgentsConfigSchema>;

/**
 * Mode configuration type
 */
export type ModeConfig = z.infer<typeof ModeConfigSchema>;

/**
 * Reduction configuration type
 */
export type ReductionConfig = z.infer<typeof ReductionConfigSchema>;

/**
 * Safety configuration type
 */
export type SafetyConfig = z.infer<typeof SafetyConfigSchema>;

/**
 * Output configuration type
 */
export type OutputConfig = z.infer<typeof OutputConfigSchema>;

/**
 * Intent configuration type
 */
export type IntentConfig = z.infer<typeof IntentConfigSchema>;
