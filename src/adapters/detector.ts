import { z } from "zod";
import type { IntentId } from "../core/intents/schema";
import { listIntentIds } from "../core/intents/schema";

import { defaultSystemProbe } from "./probe";
import { applySpecToSummary, loadAdapterSpec } from "./spec-loader";
import type {
  AdapterCapabilities,
  AdapterId,
  AdapterOutputSchema,
  AdapterSpec,
  AdapterSummary,
  DetectionOptions,
  SystemProbe,
} from "./types";

const adapterSpecs: AdapterSpec[] = [
  {
    id: "claude-code",
    name: "Claude Code",
    binary: "claude-code",
    versionPattern: /claude-code\s+(?<version>[\d.]+)/i,
    defaultCapabilities: {
      jsonOutput: true,
      streaming: true,
      stdin: true,
      session: false,
      network: false,
      read: true,
      grep: true,
      execute: true,
      write: true,
      git: false,
    },
    supportedIntents: ["review", "question", "analyze"],
    defaultSchemaVersion: "1.0.0",
  },
  {
    id: "codex",
    name: "Codex",
    binary: "codex",
    versionPattern: /^(?:codex(?:-cli)?\s+)?(?<version>[0-9A-Za-z._-]+)/i,
    defaultCapabilities: {
      jsonOutput: true,
      streaming: false,
      stdin: false,
      session: true,
      network: false,
      read: true,
      grep: true,
      execute: true,
      write: true,
      git: false,
    },
    supportedIntents: ["review", "refactor", "fix"],
    defaultSchemaVersion: "1.0.0",
  },
  {
    id: "gemini",
    name: "Gemini",
    binary: "gemini",
    versionPattern: /^(?:gemini(?:-cli)?\s+)?(?<version>[0-9A-Za-z._-]+)/i,
    defaultCapabilities: {
      jsonOutput: true,
      streaming: true,
      stdin: false,
      session: true,
      network: true,
      read: true,
      grep: true,
      execute: false,
      write: false,
      git: false,
    },
    supportedIntents: ["review", "question", "analyze"],
    defaultSchemaVersion: "1.0.0",
  },
  {
    id: "factory-droid",
    name: "Factory Droid",
    binary: "droid",
    versionPattern:
      /^(?:factory[-\s]?droid|droid)\s+(?<version>[0-9A-Za-z._-]+)/i,
    defaultCapabilities: {
      jsonOutput: false,
      streaming: false,
      stdin: true,
      session: false,
      network: true,
      read: true,
      grep: true,
      execute: true,
      write: true,
      git: true,
    },
    supportedIntents: listIntentIds(),
    defaultSchemaVersion: "1.0.0",
  },
  {
    id: "opencode",
    name: "OpenCode",
    binary: "opencode",
    versionPattern: /^(?:opencode(?:-cli)?\s+)?(?<version>[0-9A-Za-z._-]+)/i,
    defaultCapabilities: {
      jsonOutput: true,
      streaming: true,
      stdin: true,
      session: true,
      network: true,
      read: true,
      grep: true,
      execute: true,
      write: true,
      git: true,
    },
    supportedIntents: ["review", "refactor", "question", "analyze"],
    defaultSchemaVersion: "1.0.0",
  },
  {
    id: "amp",
    name: "Amp",
    binary: "amp",
    versionPattern: /^(?<version>[0-9A-Za-z._-]+)/i,
    defaultCapabilities: {
      jsonOutput: true,
      streaming: true,
      stdin: true,
      session: false,
      network: true,
      read: true,
      grep: true,
      execute: true,
      write: true,
      git: true,
    },
    supportedIntents: listIntentIds(),
    defaultSchemaVersion: "1.0.0",
  },
];

const FALLBACK_VERSION_PATTERN = /\d[\w.-]*/;
const WHITESPACE_PATTERN = /\s+/;
const DIGIT_PATTERN = /\d/;

function parseVersion(output: string, pattern: RegExp): string | null {
  const trimmed = output.trim();
  if (!trimmed) {
    return null;
  }

  const patternMatch = trimmed.match(pattern);
  const patternVersion =
    (patternMatch?.groups as { version?: string } | undefined)?.version ??
    (patternMatch?.[1] ? patternMatch[1] : undefined);

  if (patternVersion && patternVersion.trim().length > 0) {
    return patternVersion.trim();
  }

  const fallbackMatch = trimmed.match(FALLBACK_VERSION_PATTERN);
  if (fallbackMatch?.[0]) {
    return fallbackMatch[0];
  }

  const tokenWithDigits = trimmed
    .split(WHITESPACE_PATTERN)
    .find((token) => DIGIT_PATTERN.test(token));
  return tokenWithDigits ?? null;
}

const capabilitySchema = z.object({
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

function sanitizeCapabilities(
  candidate: AdapterCapabilities
): AdapterCapabilities {
  const result = capabilitySchema.safeParse(candidate);
  if (!result.success) {
    throw new Error(
      `Invalid capability configuration: ${result.error.message}`
    );
  }
  return result.data;
}

async function detectAdapter(
  spec: AdapterSpec,
  probe: SystemProbe,
  timeline?: DetectionOptions["timeline"]
): Promise<AdapterSummary | null> {
  if (timeline) {
    await timeline.emit({
      type: "adapterStarted",
      adapterId: spec.id,
    });
  }
  const binaryPath = await probe.which(spec.binary);
  if (!binaryPath) {
    if (timeline) {
      await timeline.emit({
        type: "adapterCompleted",
        adapterId: spec.id,
        success: false,
      });
    }
    return null;
  }

  const versionResult = await probe.run([spec.binary, "--version"]);
  const version =
    versionResult.exitCode === 0
      ? parseVersion(versionResult.stdout, spec.versionPattern)
      : null;
  const fallbackVersion = version ?? "unknown";

  const detectedAt = Date.now();

  const outputSchemas = Object.fromEntries(
    listIntentIds().map((intent) => [intent, undefined])
  ) as Record<IntentId, AdapterOutputSchema | undefined>;

  const baseSummary: AdapterSummary = {
    id: spec.id,
    name: spec.name,
    binary: binaryPath,
    version: fallbackVersion,
    capabilities: sanitizeCapabilities(spec.defaultCapabilities),
    supportedIntents: spec.supportedIntents,
    schemaVersion: spec.defaultSchemaVersion,
    outputSchemas,
    flags: {},
    detectedAt,
  } satisfies AdapterSummary;

  const providerSpec = await loadAdapterSpec(spec.id, fallbackVersion);
  const summary = providerSpec
    ? applySpecToSummary(baseSummary, providerSpec)
    : baseSummary;

  if (timeline) {
    await timeline.emit({
      type: "adapterCompleted",
      adapterId: summary.id,
      intent: undefined,
      success: true,
    });
  }

  return summary;
}

export async function detectAdapters(
  options: DetectionOptions = {}
): Promise<AdapterSummary[]> {
  const probe = options.probe ?? defaultSystemProbe;
  const timeline = options.timeline;
  const summaries: AdapterSummary[] = [];

  if (timeline) {
    await timeline.emit({ type: "detectionStarted" });
  }

  for (const spec of adapterSpecs) {
    const summary = await detectAdapter(spec, probe, timeline);
    if (summary) {
      summaries.push(summary);
    }
  }

  if (timeline) {
    await timeline.emit({
      type: "detectionCompleted",
      adapters: summaries.map((adapter) => ({
        id: adapter.id,
        version: adapter.version,
        capabilities: { ...adapter.capabilities },
      })),
    });
  }

  return summaries;
}

let cachedAdapters: AdapterSummary[] | null = null;

export async function listAdapters(
  options: DetectionOptions = {}
): Promise<AdapterSummary[]> {
  if (!cachedAdapters) {
    cachedAdapters = await detectAdapters(options);
  }
  return cachedAdapters;
}

export async function getAdapter(
  id: AdapterId,
  options: DetectionOptions = {}
): Promise<AdapterSummary | null> {
  const adapters = await listAdapters(options);
  return adapters.find((adapter) => adapter.id === id) ?? null;
}

export function resetAdapterCache(): void {
  cachedAdapters = null;
}

export { adapterSpecs };
