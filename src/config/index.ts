/**
 * Configuration system for Switchback
 *
 * Loads and merges configuration from multiple sources:
 * 1. Built-in defaults
 * 2. Global config (~/.config/switchback/config.toml)
 * 3. Project config (./sb.config.toml)
 *
 * @module config
 */

export {
  ConfigSchema,
  AgentsConfigSchema,
  ModeConfigSchema,
  ReductionConfigSchema,
  SafetyConfigSchema,
  OutputConfigSchema,
  IntentConfigSchema,
  type Config,
  type AgentsConfig,
  type ModeConfig,
  type ReductionConfig,
  type SafetyConfig,
  type OutputConfig,
  type IntentConfig,
} from './schema';

export { DEFAULT_CONFIG } from './defaults';

export {
  loadConfig,
  getConfig,
  clearConfigCache,
  getGlobalConfigPath,
  getProjectConfigPath,
  ConfigError,
} from './loader';

// Re-export for convenience
import { getConfig } from './loader';
import type { Config, ModeConfig } from './schema';

/**
 * Get the default agents from configuration
 */
export async function getDefaultAgents(options?: { cwd?: string }): Promise<string[]> {
  const config = await getConfig(options);
  return config.agents.default;
}

/**
 * Get concurrency limits for agents from configuration
 */
export async function getAgentConcurrency(options?: {
  cwd?: string;
}): Promise<Record<string, number> | undefined> {
  const config = await getConfig(options);
  return config.agents.concurrency;
}

/**
 * Get custom mode configuration
 */
export async function getModeConfig(
  modeId: string,
  options?: { cwd?: string }
): Promise<ModeConfig | undefined> {
  const config = await getConfig(options);
  return config.modes[modeId];
}

/**
 * Get all custom mode configurations
 */
export async function getAllModeConfigs(options?: {
  cwd?: string;
}): Promise<Record<string, ModeConfig>> {
  const config = await getConfig(options);
  return config.modes;
}

/**
 * Get reduction configuration
 */
export async function getReductionConfig(options?: { cwd?: string }) {
  const config = await getConfig(options);
  return config.reduction;
}

/**
 * Get safety configuration
 */
export async function getSafetyConfig(options?: { cwd?: string }) {
  const config = await getConfig(options);
  return config.safety;
}

/**
 * Get output configuration
 */
export async function getOutputConfig(options?: { cwd?: string }) {
  const config = await getConfig(options);
  return config.output;
}

/**
 * Get configuration for a specific intent
 */
export async function getIntentConfig(intentName: string, options?: { cwd?: string }) {
  const config = await getConfig(options);
  return config.intents[intentName];
}
