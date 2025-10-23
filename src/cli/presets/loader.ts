import { parse } from 'smol-toml';
import { access, readFile, readdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';

import type { PresetDefinition, ResolvedPreset } from './types';
import { defaultPresets } from './defaults';
import { canonicalizeAdapterIds } from '../utils/adapters';
import { toCanonicalMode } from '../utils/modes';

interface LoadOptions {
  cwd?: string;
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function coercePreset(id: string, definition: PresetDefinition | null | undefined): ResolvedPreset {
  const fallback: PresetDefinition = defaultPresets[id] ?? {
    name: id,
    prompt: '{instruction}',
    mode: 'plan',
  };

  const preset = {
    ...fallback,
    ...definition,
  } satisfies PresetDefinition;

  const name = preset.name ?? id;
  const prompt = preset.prompt ?? '{instruction}';
  const mode = toCanonicalMode(preset.mode ?? 'plan') ?? 'plan';
  const agents = canonicalizeAdapterIds(preset.agents)?.map((id) => id) ?? [];
  const reports = preset.reports ?? [];

  return {
    id,
    name,
    description: preset.description,
    prompt,
    mode,
    agents,
    reports,
  } satisfies ResolvedPreset;
}

async function loadPresetFromFile(id: string, filePath: string): Promise<ResolvedPreset | null> {
  if (!(await fileExists(filePath))) {
    return null;
  }

  const raw = await readFile(filePath, 'utf8');
  const parsed = parse(raw) as PresetDefinition;
  return coercePreset(id, parsed);
}

export async function loadPreset(id: string, options: LoadOptions = {}): Promise<ResolvedPreset> {
  const cwd = options.cwd ?? process.cwd();
  const customPath = path.join(cwd, '.switchback', 'prompts', `${id}.toml`);

  const fromFile = await loadPresetFromFile(id, customPath);
  if (fromFile) return fromFile;

  const fallback = defaultPresets[id];
  if (fallback) return coercePreset(id, fallback);

  throw new Error(`Preset \"${id}\" not found`);
}

export async function listPresetIds(options: LoadOptions = {}): Promise<string[]> {
  const ids = new Set<string>(Object.keys(defaultPresets));
  const cwd = options.cwd ?? process.cwd();
  const presetsDir = path.join(cwd, '.switchback', 'prompts');

  try {
    const entries = await readdir(presetsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      if (!entry.name.endsWith('.toml')) continue;
      const id = entry.name.replace(/\.toml$/, '');
      ids.add(id);
    }
  } catch {
    // ignore missing directory or unsupported Bun.file.dir
  }

  return Array.from(ids).sort();
}
