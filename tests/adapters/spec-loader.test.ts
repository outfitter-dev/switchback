import { describe, expect, it } from "vitest";
import { adapterSpecs } from "../../src/adapters/detector";
import {
  applySpecToSummary,
  loadAdapterSpec,
  mergeCapabilities,
} from "../../src/adapters/spec-loader";
import type { AdapterSummary } from "../../src/adapters/types";
import { listIntentIds } from "../../src/core/intents/schema";

const claudeSpecPromise = loadAdapterSpec("claude-code", "2.1.5");
const codexSpecPromise = loadAdapterSpec("codex", "1.9.0");
const ampSpecPromise = loadAdapterSpec("amp", "0.0.1757275274-gd82eac");

describe("provider spec loader", () => {
  it("loads spec directly when version matches", async () => {
    const spec = await claudeSpecPromise;
    expect(spec?.schemaVersion).toBe("1.0.0");
    expect(spec?.flags.permissionMode).toBe("--permission-mode");
  });

  it("falls back using version map when exact spec missing", async () => {
    const spec = await loadAdapterSpec("codex", "1.8.0");
    expect(spec?.toolVersion).toBe("1.9.0");
  });

  it("merges capabilities from spec over defaults", async () => {
    const codexSpec = await codexSpecPromise;
    expect(codexSpec).toBeTruthy();

    const codexAdapter = adapterSpecs.find((entry) => entry.id === "codex");
    if (!(codexSpec && codexAdapter)) {
      throw new Error("codex spec or adapter missing");
    }

    const merged = mergeCapabilities(
      codexSpec,
      codexAdapter.defaultCapabilities
    );
    expect(merged.network).toBe(true);
    expect(merged.execute).toBe(true);
  });

  it("applies spec data to adapter summary", async () => {
    const spec = await claudeSpecPromise;
    if (!spec) {
      throw new Error("claude code spec missing");
    }

    const baseSummary: AdapterSummary = {
      id: "claude-code",
      name: "Claude Code",
      binary: "/usr/local/bin/claude-code",
      version: "2.1.5",
      capabilities: {
        jsonOutput: false,
        streaming: false,
        stdin: false,
        session: false,
        network: false,
        read: true,
        grep: true,
        execute: false,
        write: false,
        git: false,
      },
      supportedIntents: ["review"],
      schemaVersion: "0.0.0",
      outputSchemas: Object.fromEntries(
        listIntentIds().map((intent) => [intent, undefined])
      ) as AdapterSummary["outputSchemas"],
      flags: {},
      detectedAt: Date.now(),
    };

    const merged = applySpecToSummary(baseSummary, spec);
    expect(merged.schemaVersion).toBe("1.0.0");
    expect(merged.capabilities.jsonOutput).toBe(true);
    expect(merged.outputSchemas.review?.fields).toContain("findings");
  });

  it("loads amp spec data for current version", async () => {
    const spec = await ampSpecPromise;
    expect(spec?.capabilities.network).toBe(true);
    expect(spec?.outputSchemas.fix?.fields).toContain("validation");
  });
});
