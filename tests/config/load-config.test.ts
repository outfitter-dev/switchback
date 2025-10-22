import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { existsSync } from 'node:fs';
import { rm, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  loadConfig,
  getConfig,
  clearConfigCache,
  getGlobalConfigPath,
  getProjectConfigPath,
  ConfigError,
  DEFAULT_CONFIG,
} from '../../src/config';

describe('configuration system', () => {
  const testDir = path.join(process.cwd(), '.test-config');

  beforeEach(async () => {
    // Clean up test directory
    if (existsSync(testDir)) {
      await rm(testDir, { recursive: true, force: true });
    }
    await mkdir(testDir, { recursive: true });

    // Clear config cache before each test
    clearConfigCache();
  });

  afterEach(async () => {
    // Clean up test directory
    if (existsSync(testDir)) {
      await rm(testDir, { recursive: true, force: true });
    }

    // Clear cache after test
    clearConfigCache();
  });

  describe('loadConfig', () => {
    it('returns default config when no config files exist', async () => {
      const config = await loadConfig({ cwd: testDir });

      expect(config).toEqual(DEFAULT_CONFIG);
    });

    it('merges project config over defaults', async () => {
      const projectConfigPath = path.join(testDir, 'sb.config.toml');
      await writeFile(
        projectConfigPath,
        `
[agents]
default = ["claude-code", "gemini"]

[reduction]
enabled = true
defaultStrategy = "summary"
`
      );

      const config = await loadConfig({ cwd: testDir });

      expect(config.agents.default).toEqual(['claude-code', 'gemini']);
      expect(config.reduction.enabled).toBe(true);
      expect(config.reduction.defaultStrategy).toBe('summary');
      // Should still have defaults for other fields
      expect(config.safety.preferPatches).toBe(true);
    });

    it('applies defaults for missing fields', async () => {
      const projectConfigPath = path.join(testDir, 'sb.config.toml');
      await writeFile(
        projectConfigPath,
        `
[agents]
default = ["codex"]
`
      );

      const config = await loadConfig({ cwd: testDir });

      expect(config.agents.default).toEqual(['codex']);
      // All other config should be defaults
      expect(config.reduction).toEqual(DEFAULT_CONFIG.reduction);
      expect(config.safety).toEqual(DEFAULT_CONFIG.safety);
      expect(config.output).toEqual(DEFAULT_CONFIG.output);
    });

    it('validates and accepts custom mode definitions', async () => {
      const projectConfigPath = path.join(testDir, 'sb.config.toml');
      await writeFile(
        projectConfigPath,
        `
[modes.strict-review]
requires = { read = true, grep = true }
forbids = { write = true, execute = true }
`
      );

      const config = await loadConfig({ cwd: testDir });

      expect(config.modes['strict-review']).toEqual({
        requires: { read: true, grep: true },
        forbids: { write: true, execute: true },
      });
    });

    it('validates and accepts intent-specific configuration', async () => {
      const projectConfigPath = path.join(testDir, 'sb.config.toml');
      await writeFile(
        projectConfigPath,
        `
[intents.review]
mode = "plan"
defaultAgents = ["claude-code", "codex"]
`
      );

      const config = await loadConfig({ cwd: testDir });

      expect(config.intents.review).toEqual({
        mode: 'plan',
        defaultAgents: ['claude-code', 'codex'],
      });
    });

    it('throws ConfigError for invalid TOML syntax', async () => {
      const projectConfigPath = path.join(testDir, 'sb.config.toml');
      await writeFile(
        projectConfigPath,
        `
[agents
invalid toml syntax
`
      );

      await expect(loadConfig({ cwd: testDir })).rejects.toThrow(ConfigError);
    });

    it('deep merges nested objects', async () => {
      const projectConfigPath = path.join(testDir, 'sb.config.toml');
      await writeFile(
        projectConfigPath,
        `
[reduction]
enabled = true
# defaultStrategy and other fields should come from defaults
`
      );

      const config = await loadConfig({ cwd: testDir });

      expect(config.reduction.enabled).toBe(true);
      expect(config.reduction.defaultStrategy).toBe('consolidate'); // from defaults
      expect(config.reduction.defaultAgent).toBe('claude-code'); // from defaults
    });

    it('handles agent concurrency configuration', async () => {
      const projectConfigPath = path.join(testDir, 'sb.config.toml');
      await writeFile(
        projectConfigPath,
        `
[agents.concurrency]
claude-code = 2
codex = 3
gemini = 4
`
      );

      const config = await loadConfig({ cwd: testDir });

      expect(config.agents.concurrency).toEqual({
        'claude-code': 2,
        codex: 3,
        gemini: 4,
      });
    });
  });

  describe('getConfig', () => {
    it('caches configuration after first load', async () => {
      const projectConfigPath = path.join(testDir, 'sb.config.toml');
      await writeFile(
        projectConfigPath,
        `
[agents]
default = ["claude-code"]
`
      );

      const config1 = await getConfig({ cwd: testDir });
      const config2 = await getConfig({ cwd: testDir });

      // Should return the same cached instance
      expect(config1).toBe(config2);
    });

    it('reloads config after cache is cleared', async () => {
      const projectConfigPath = path.join(testDir, 'sb.config.toml');
      await writeFile(
        projectConfigPath,
        `
[agents]
default = ["claude-code"]
`
      );

      const config1 = await getConfig({ cwd: testDir });
      expect(config1.agents.default).toEqual(['claude-code']);

      // Modify config file
      await writeFile(
        projectConfigPath,
        `
[agents]
default = ["gemini"]
`
      );

      // Should still return cached version
      const config2 = await getConfig({ cwd: testDir });
      expect(config2.agents.default).toEqual(['claude-code']);

      // Clear cache and reload
      clearConfigCache();
      const config3 = await getConfig({ cwd: testDir });
      expect(config3.agents.default).toEqual(['gemini']);
    });
  });

  describe('config path helpers', () => {
    it('getProjectConfigPath returns sb.config.toml in cwd', () => {
      const configPath = getProjectConfigPath(testDir);
      expect(configPath).toBe(path.join(testDir, 'sb.config.toml'));
    });

    it('getGlobalConfigPath returns platform-specific path', () => {
      const globalPath = getGlobalConfigPath();
      expect(globalPath).toContain('switchback');
      expect(globalPath).toContain('config.toml');

      // Should be platform-appropriate
      if (process.platform === 'darwin') {
        expect(globalPath).toContain('Library/Application Support');
      } else if (process.platform === 'win32') {
        expect(globalPath).toContain('AppData');
      } else {
        expect(globalPath).toContain('.config');
      }
    });
  });

  describe('validation', () => {
    it('validates reduction.defaultStrategy enum values', async () => {
      const projectConfigPath = path.join(testDir, 'sb.config.toml');
      await writeFile(
        projectConfigPath,
        `
[reduction]
defaultStrategy = "invalid-strategy"
`
      );

      await expect(loadConfig({ cwd: testDir })).rejects.toThrow();
    });

    it('validates output.format enum values', async () => {
      const projectConfigPath = path.join(testDir, 'sb.config.toml');
      await writeFile(
        projectConfigPath,
        `
[output]
format = "xml"  # invalid, should be 'text' or 'json'
`
      );

      await expect(loadConfig({ cwd: testDir })).rejects.toThrow();
    });

    it('validates boolean fields', async () => {
      const projectConfigPath = path.join(testDir, 'sb.config.toml');
      await writeFile(
        projectConfigPath,
        `
[safety]
preferPatches = "yes"  # invalid, should be boolean
`
      );

      await expect(loadConfig({ cwd: testDir })).rejects.toThrow();
    });
  });
});
