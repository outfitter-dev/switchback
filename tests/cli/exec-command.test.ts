import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { mkdtemp, writeFile, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { runExecCommand } from '../../src/cli/commands/exec';
import type { AdapterId, SystemProbe } from '../../src/adapters/types';
import { adapterSpecs } from '../../src/adapters/detector';

const detectedBinaries = new Map<AdapterId, string>([
  ['claude-code', '/usr/local/bin/claude-code'],
]);

const runResponses = new Map<string, { exitCode: number; stdout: string; stderr: string }>([
  ['claude-code --version', { exitCode: 0, stdout: 'claude-code 2.1.5', stderr: '' }],
]);

const probe: SystemProbe = {
  async which(command: string) {
    for (const spec of adapterSpecs) {
      if (spec.binary === command && detectedBinaries.has(spec.id)) {
        return detectedBinaries.get(spec.id) ?? null;
      }
    }
    return null;
  },
  async run(command: string[]) {
    const key = `${command.join(' ')}`;
    const response = runResponses.get(key);
    if (!response) {
      return { exitCode: 127, stdout: '', stderr: 'command not found' };
    }
    return response;
  },
};

describe('runExecCommand', () => {
  let tempDir: string | null = null;

  afterEach(async () => {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it('loads a built-in preset and resolves prompt', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await runExecCommand({
      presetId: 'ask',
      instruction: 'What is the release status?',
      json: true,
      probe,
    });

    expect(result.preset.id).toBe('ask');
    expect(result.prompt).toContain('What is the release status?');
    expect(result.allowedAgents).toContain('claude');

    logSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it('loads preset overrides from .switchback/prompts', async () => {
    tempDir = await mkdtemp(path.join(tmpdir(), 'sb-presets-'));
    const promptsDir = path.join(tempDir, '.switchback', 'prompts');
    await mkdir(promptsDir, { recursive: true });
    await writeFile(
      path.join(promptsDir, 'custom.toml'),
      `name = "Custom"\nmode = "plan"\nprompt = "Custom prompt: {instruction}"\nagents = ["claude"]\n`
    );

    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await runExecCommand({
      presetId: 'custom',
      instruction: 'Do the custom thing',
      json: true,
      probe,
      cwd: tempDir,
    });

    expect(result.preset.name).toBe('Custom');
    expect(result.prompt).toContain('Custom prompt: Do the custom thing');

    logSpy.mockRestore();
  });
});
