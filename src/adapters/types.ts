import type { IntentId } from "../core/intents/schema";

export type AdapterId = "claude-code" | "codex" | "gemini" | "factory-droid";

export type AdapterCapabilities = {
  jsonOutput: boolean;
  streaming: boolean;
  stdin: boolean;
  session: boolean;
  network: boolean;
};

export type AdapterSummary = {
  id: AdapterId;
  name: string;
  binary: string;
  version: string;
  capabilities: AdapterCapabilities;
  supportedIntents: IntentId[];
  detectedAt: number;
};

export type AdapterSpec = {
  id: AdapterId;
  name: string;
  binary: string;
  versionPattern: RegExp;
  defaultCapabilities: AdapterCapabilities;
  supportedIntents: IntentId[];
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
};
