import { parse } from 'smol-toml';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { readFile as nodeReadFile } from 'node:fs/promises';
import { ConfigSchema, type Config } from './schema';
import { DEFAULT_CONFIG } from './defaults';

/**
 * Error thrown when configuration loading or validation fails
 */
export class ConfigError extends Error {
  public override readonly cause?: Error;

  constructor(
    message: string,
    public readonly operation: string,
    cause?: Error
  ) {
    super(message);
    this.name = 'ConfigError';
    this.cause = cause;
  }
}

/**
 * Deep merge two objects, with values from `source` taking precedence
 */
function deepMerge<T extends Record<string, any>>(target: T, source: Partial<T>): T {
  const result = { ...target };

  for (const key in source) {
    const sourceValue = source[key];
    const targetValue = target[key];

    if (sourceValue === undefined) {
      continue;
    }

    if (
      typeof sourceValue === 'object' &&
      sourceValue !== null &&
      !Array.isArray(sourceValue) &&
      typeof targetValue === 'object' &&
      targetValue !== null &&
      !Array.isArray(targetValue)
    ) {
      result[key] = deepMerge(targetValue, sourceValue);
    } else {
      result[key] = sourceValue as T[Extract<keyof T, string>];
    }
  }

  return result;
}

/**
 * Get the path to the global configuration file
 *
 * Platform-specific paths:
 * - macOS: ~/Library/Application Support/switchback/config.toml
 * - Linux: ~/.config/switchback/config.toml
 * - Windows: %APPDATA%\switchback\config.toml
 */
export function getGlobalConfigPath(): string {
  const platform = process.platform;

  if (platform === 'darwin') {
    return path.join(homedir(), 'Library', 'Application Support', 'switchback', 'config.toml');
  } else if (platform === 'win32') {
    const appData = process.env.APPDATA || path.join(homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'switchback', 'config.toml');
  } else {
    // Linux and other Unix-like systems
    const xdgConfigHome = process.env.XDG_CONFIG_HOME || path.join(homedir(), '.config');
    return path.join(xdgConfigHome, 'switchback', 'config.toml');
  }
}

/**
 * Get the path to the project configuration file
 */
export function getProjectConfigPath(cwd: string = process.cwd()): string {
  return path.join(cwd, 'sb.config.toml');
}

/**
 * Read and parse a TOML configuration file
 *
 * Returns an empty object if the file doesn't exist.
 * Throws ConfigError if the file exists but cannot be read or parsed.
 */
async function readTomlConfig(filePath: string): Promise<Partial<Config>> {
  if (!existsSync(filePath)) {
    return {};
  }

  try {
    const bun = globalThis.Bun;
    const content = bun ? await bun.file(filePath).text() : await nodeReadFile(filePath, 'utf8');
    const parsed = parse(content);
    return parsed as Partial<Config>;
  } catch (error) {
    throw new ConfigError(
      `Failed to read config file: ${error instanceof Error ? error.message : String(error)}`,
      'read',
      error instanceof Error ? error : undefined
    );
  }
}

/**
 * Load and merge configuration from all sources
 *
 * Configuration is merged in the following order (later takes precedence):
 * 1. DEFAULT_CONFIG (built-in defaults)
 * 2. Global config (~/.config/switchback/config.toml)
 * 3. Project config (./sb.config.toml)
 *
 * @param options - Configuration loading options
 * @returns Validated and merged configuration
 */
export async function loadConfig(options: { cwd?: string } = {}): Promise<Config> {
  const cwd = options.cwd ?? process.cwd();

  try {
    // Load all config sources
    const globalConfigPath = getGlobalConfigPath();
    const projectConfigPath = getProjectConfigPath(cwd);

    const globalConfig = await readTomlConfig(globalConfigPath);
    const projectConfig = await readTomlConfig(projectConfigPath);

    // Merge configs with precedence: defaults < global < project
    let merged = deepMerge(DEFAULT_CONFIG, globalConfig);
    merged = deepMerge(merged, projectConfig);

    // Validate against schema
    const validated = ConfigSchema.parse(merged);

    return validated;
  } catch (error) {
    if (error instanceof ConfigError) {
      throw error;
    }

    throw new ConfigError(
      `Failed to load config: ${error instanceof Error ? error.message : String(error)}`,
      'load',
      error instanceof Error ? error : undefined
    );
  }
}

/**
 * Cache for loaded configuration
 */
let configCache: Config | null = null;

/**
 * Get the current configuration, loading it if not already cached
 *
 * This function caches the configuration after the first load.
 * Use `clearConfigCache()` to force a reload.
 */
export async function getConfig(options: { cwd?: string } = {}): Promise<Config> {
  if (configCache === null) {
    configCache = await loadConfig(options);
  }
  return configCache;
}

/**
 * Clear the configuration cache
 *
 * Call this to force a reload on the next `getConfig()` call.
 */
export function clearConfigCache(): void {
  configCache = null;
}
