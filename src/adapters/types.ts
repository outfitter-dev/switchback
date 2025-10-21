import type { IntentId } from '../core/intents';

export type AdapterId = 'claude-code' | 'codex' | 'gemini' | 'factory-droid';

export interface AdapterCapabilities {
  jsonOutput: boolean;
  streaming: boolean;
  stdin: boolean;
  session: boolean;
  network: boolean;
}

export interface AdapterSummary {
  id: AdapterId;
  name: string;
  binary: string;
  version: string;
  capabilities: AdapterCapabilities;
  supportedIntents: IntentId[];
  detectedAt: number;
}

export interface AdapterSpec {
  id: AdapterId;
  name: string;
  binary: string;
  versionPattern: RegExp;
  defaultCapabilities: AdapterCapabilities;
  supportedIntents: IntentId[];
}

export interface CommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export interface SystemProbe {
  which(command: string): Promise<string | null>;
  run(command: string[], options?: { cwd?: string }): Promise<CommandResult>;
}

export interface DetectionOptions {
  probe?: SystemProbe;
}
