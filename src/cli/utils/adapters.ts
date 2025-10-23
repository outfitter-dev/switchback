const displayAliasMap: Record<string, string> = {
  'claude-code': 'claude',
  'factory-droid': 'droid',
};

const aliasToCanonicalMap: Record<string, string> = {
  claude: 'claude-code',
  'claude-code': 'claude-code',
  droid: 'factory-droid',
  'factory-droid': 'factory-droid',
  codex: 'codex',
  gemini: 'gemini',
  opencode: 'opencode',
  amp: 'amp',
};

export function toDisplayAdapterId(id: string): string {
  return displayAliasMap[id] ?? id;
}

export function toCanonicalAdapterId(id: string): string {
  return aliasToCanonicalMap[id] ?? id;
}

export function canonicalizeAdapterIds(ids?: string[] | null): string[] | undefined {
  if (!ids || ids.length === 0) return undefined;
  const tokens = ids.flatMap((value) => value.split(','));
  const mapped = tokens
    .map((id) => toCanonicalAdapterId(id.trim().toLowerCase()))
    .filter((id) => id.length > 0);
  if (mapped.length === 0) return undefined;
  return Array.from(new Set(mapped));
}

export function displayAdapterIds(ids: string[]): string[] {
  return ids.map((id) => toDisplayAdapterId(id));
}
