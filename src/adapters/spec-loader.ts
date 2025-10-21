import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import type { IntentId } from "../core/intents/schema";
import type {
  AdapterCapabilities,
  AdapterId,
  AdapterOutputSchema,
  AdapterSummary,
} from "./types";

const PROVIDERS_ROOT = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../packages/providers"
);

const CapabilitySchema = z.object({
  jsonOutput: z.boolean(),
  streaming: z.boolean(),
  stdin: z.boolean(),
  session: z.boolean(),
  network: z.boolean(),
  read: z.boolean(),
  grep: z.boolean(),
  execute: z.boolean(),
  write: z.boolean(),
  git: z.boolean(),
});

const OutputSchemaSpec = z.object({
  schemaVersion: z.string(),
  fields: z.array(z.string()),
});

const ToolSpecSchema = z.object({
  toolVersion: z.string(),
  schemaVersion: z.string(),
  capabilities: CapabilitySchema,
  flags: z.record(z.string(), z.string().optional()).default({}),
  outputSchemas: z.record(z.string(), OutputSchemaSpec).default({}),
});

const SchemaVersionInfoSchema = z.object({
  description: z.string().optional(),
  toolVersions: z.array(z.string()),
  introduced: z.string().optional(),
  specVersion: z.string().optional(),
});

const VersionMapSchema = z.object({
  schemaVersions: z.record(z.string(), SchemaVersionInfoSchema),
});

type ToolSpec = z.infer<typeof ToolSpecSchema>;
type VersionMap = z.infer<typeof VersionMapSchema>;

async function readJsonFile<T>(
  path: string,
  schema: z.ZodType<T>
): Promise<T | null> {
  try {
    const bunRuntime = globalThis.Bun;
    if (bunRuntime) {
      const file = bunRuntime.file(path);
      if (!(await file.exists())) {
        return null;
      }
      const content = await file.text();
      return schema.parse(JSON.parse(content));
    }

    const buffer = await readFile(path, "utf8").catch(() => null);
    if (!buffer) {
      return null;
    }
    return schema.parse(JSON.parse(buffer));
  } catch (_error) {
    return null;
  }
}

function providerRoot(adapterId: AdapterId): string {
  return join(PROVIDERS_ROOT, adapterId);
}

function buildSpecPath(adapterId: AdapterId, version: string): string {
  return join(providerRoot(adapterId), "specs", `${version}.json`);
}

function buildVersionMapPath(adapterId: AdapterId): string {
  return join(providerRoot(adapterId), "version-map.json");
}

function loadVersionMap(adapterId: AdapterId): Promise<VersionMap | null> {
  return readJsonFile(buildVersionMapPath(adapterId), VersionMapSchema);
}

function selectSpecVersion(version: string, map: VersionMap): string | null {
  for (const entry of Object.values(map.schemaVersions)) {
    const [canonicalVersion] = entry.toolVersions;
    if (!canonicalVersion) {
      continue;
    }
    if (entry.toolVersions.includes(version)) {
      return entry.specVersion ?? canonicalVersion;
    }
  }

  // fallback to first schema version entry (deterministic ordering by keys)
  const entries = Object.values(map.schemaVersions);
  if (entries.length === 0) {
    return null;
  }
  const [first] = entries;
  if (!first) {
    return null;
  }
  const fallbackVersion = first.specVersion ?? first.toolVersions[0];
  return fallbackVersion ?? null;
}

export async function loadAdapterSpec(
  adapterId: AdapterId,
  version: string
): Promise<ToolSpec | null> {
  const directSpec = await readJsonFile(
    buildSpecPath(adapterId, version),
    ToolSpecSchema
  );
  if (directSpec) {
    return directSpec;
  }

  const versionMap = await loadVersionMap(adapterId);
  if (!versionMap) {
    return null;
  }

  const mappedVersion = selectSpecVersion(version, versionMap);
  if (!mappedVersion) {
    return null;
  }

  return readJsonFile(buildSpecPath(adapterId, mappedVersion), ToolSpecSchema);
}

export function mergeCapabilities(
  spec: ToolSpec,
  fallback: AdapterCapabilities
): AdapterCapabilities {
  return {
    jsonOutput: spec.capabilities.jsonOutput ?? fallback.jsonOutput,
    streaming: spec.capabilities.streaming ?? fallback.streaming,
    stdin: spec.capabilities.stdin ?? fallback.stdin,
    session: spec.capabilities.session ?? fallback.session,
    network: spec.capabilities.network ?? fallback.network,
    read: spec.capabilities.read ?? fallback.read,
    grep: spec.capabilities.grep ?? fallback.grep,
    execute: spec.capabilities.execute ?? fallback.execute,
    write: spec.capabilities.write ?? fallback.write,
    git: spec.capabilities.git ?? fallback.git,
  } satisfies AdapterCapabilities;
}

export function mergeOutputSchemas(
  spec: ToolSpec
): Record<string, AdapterOutputSchema> {
  const entries: [string, AdapterOutputSchema][] = Object.entries(
    spec.outputSchemas
  ).map(([intentId, schema]) => [
    intentId,
    { schemaVersion: schema.schemaVersion, fields: schema.fields },
  ]);
  return Object.fromEntries(entries);
}

export function mergeFlags(spec: ToolSpec): Record<string, string> {
  return Object.fromEntries(
    Object.entries(spec.flags).filter(
      ([, value]) => typeof value === "string"
    ) as [string, string][]
  );
}

export function applySpecToSummary(
  summary: AdapterSummary,
  spec: ToolSpec
): AdapterSummary {
  const mergedOutputSchemas: Record<IntentId, AdapterOutputSchema | undefined> =
    {
      ...summary.outputSchemas,
    };

  for (const [intentId, schema] of Object.entries(spec.outputSchemas)) {
    mergedOutputSchemas[intentId as IntentId] = {
      schemaVersion: schema.schemaVersion,
      fields: schema.fields,
    };
  }

  return {
    ...summary,
    schemaVersion: spec.schemaVersion,
    capabilities: mergeCapabilities(spec, summary.capabilities),
    outputSchemas: mergedOutputSchemas,
    flags: { ...summary.flags, ...mergeFlags(spec) },
  };
}
