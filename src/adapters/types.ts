import type { IntentId } from "../core/intents/schema";
import type { EventTimeline } from "../observability/events";

export type AdapterId =
  | "claude-code"
  | "codex"
  | "gemini"
  | "factory-droid"
  | "opencode"
  | "amp";

export type AdapterCapabilities = {
  jsonOutput: boolean;
  streaming: boolean;
  stdin: boolean;
  session: boolean;
  network: boolean;
  read: boolean;
  grep: boolean;
  execute: boolean;
  write: boolean;
  git: boolean;
};

export type AdapterOutputSchema = {
  schemaVersion: string;
  fields: string[];
};

export type AdapterSummary = {
  id: AdapterId;
  name: string;
  binary: string;
  version: string;
  capabilities: AdapterCapabilities;
  supportedIntents: IntentId[];
  schemaVersion: string;
  outputSchemas: Record<IntentId, AdapterOutputSchema | undefined>;
  flags: Record<string, string | undefined>;
  detectedAt: number;
};

export type AdapterSpec = {
  id: AdapterId;
  name: string;
  binary: string;
  versionPattern: RegExp;
  defaultCapabilities: AdapterCapabilities;
  supportedIntents: IntentId[];
  defaultSchemaVersion: string;
};

export type CommandResult = {
  exitCode: number;
  stdout: string;
  stderr: string;
};

export type SystemProbe = {
  which(command: string): Promise<string | null>;
  run(command: string[], options?: { cwd?: string }): Promise<CommandResult>;
};

export type DetectionOptions = {
  probe?: SystemProbe;
  timeline?: EventTimeline;
};
