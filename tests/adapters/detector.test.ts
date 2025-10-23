import { afterEach, describe, expect, it, vi } from "vitest";
import {
  adapterSpecs,
  detectAdapters,
  getAdapter,
  listAdapters,
  resetAdapterCache,
} from "../../src/adapters/detector";
import type { AdapterId, SystemProbe } from "../../src/adapters/types";
import { listIntentIds } from "../../src/core/intents/schema";
import { createEventTimeline } from "../../src/observability/events";

const detectedBinaries = new Map<AdapterId, string>([
  ["claude-code", "/usr/local/bin/claude-code"],
  ["codex", "/usr/local/bin/codex"],
]);

const runResponses = new Map<
  string,
  { exitCode: number; stdout: string; stderr: string }
>([
  [
    "claude-code --version",
    { exitCode: 0, stdout: "claude-code 2.1.5 (build 123)", stderr: "" },
  ],
  ["codex --version", { exitCode: 0, stdout: "codex-cli 1.9.0", stderr: "" }],
]);

const probe: SystemProbe = {
  which(command: string) {
    for (const spec of adapterSpecs) {
      if (spec.binary === command && detectedBinaries.has(spec.id)) {
        return Promise.resolve(detectedBinaries.get(spec.id) ?? null);
      }
    }
    return Promise.resolve(null);
  },
  run(command: string[]) {
    const key = `${command.join(" ")}`;
    const response = runResponses.get(key);
    if (!response) {
      return Promise.resolve({
        exitCode: 127,
        stdout: "",
        stderr: "command not found",
      });
    }
    return Promise.resolve(response);
  },
};

afterEach(() => {
  resetAdapterCache();
  vi.restoreAllMocks();
});

describe("adapter detection", () => {
  it("detects available adapters and parses versions", async () => {
    const adapters = await detectAdapters({ probe });

    expect(adapters).toHaveLength(2);

    const claude = adapters.find((adapter) => adapter.id === "claude-code");
    expect(claude?.version).toBe("2.1.5");
    expect(claude?.schemaVersion).toBe("1.0.0");
    expect(claude?.capabilities.jsonOutput).toBe(true);
    expect(claude?.flags.permissionMode).toBe("--permission-mode");
    expect(claude?.outputSchemas.review?.fields).toContain("findings");

    const codex = adapters.find((adapter) => adapter.id === "codex");
    expect(codex?.version).toBe("1.9.0");
    expect(codex?.capabilities.network).toBe(true); // overridden by provider spec
    expect(codex?.outputSchemas.fix?.schemaVersion).toBe("1.0.0");
  });

  it("omits adapters whose binaries are unavailable", async () => {
    detectedBinaries.delete("codex");

    const adapters = await detectAdapters({ probe });
    expect(adapters).toHaveLength(1);
    expect(adapters[0]?.id).toBe("claude-code");

    // restore for other tests
    detectedBinaries.set("codex", "/usr/local/bin/codex");
  });

  it("serves cached adapter results", async () => {
    const spy = vi.spyOn(probe, "which");

    await listAdapters({ probe });
    await listAdapters({ probe });

    expect(spy).toHaveBeenCalledTimes(adapterSpecs.length);
  });

  it("fetches a specific adapter summary", async () => {
    await resetAdapterCache();
    const summary = await getAdapter("claude-code", { probe });
    expect(summary?.supportedIntents).toContain("review");
    expect(summary?.flags.project).toBe("--project");
  });

  it("returns null when adapter is not available", async () => {
    await resetAdapterCache();
    const summary = await getAdapter("gemini", { probe });
    expect(summary).toBeNull();
  });

  it("ensures factory droid advertises all intents", () => {
    const spec = adapterSpecs.find((entry) => entry.id === "factory-droid");
    expect(spec?.supportedIntents).toEqual(listIntentIds());
  });

  it("parses complex version formats", async () => {
    const customProbe: SystemProbe = {
      which(command: string) {
        if (command === "amp") {
          return Promise.resolve("/usr/local/bin/amp");
        }
        return Promise.resolve(null);
      },
      run(command: string[]) {
        if (command.join(" ") === "amp --version") {
          return Promise.resolve({
            exitCode: 0,
            stdout: "0.0.1761163277-g8eb493 (released 2025-10-22T20:07:05Z)",
            stderr: "",
          });
        }
        return Promise.resolve({
          exitCode: 127,
          stdout: "",
          stderr: "command not found",
        });
      },
    };

    const adapters = await detectAdapters({ probe: customProbe });
    expect(adapters).toHaveLength(1);
    expect(adapters[0]?.id).toBe("amp");
    expect(adapters[0]?.version).toBe("0.0.1761163277-g8eb493");
  });

  it("emits timeline events when provided", async () => {
    const timeline = createEventTimeline();
    await detectAdapters({ probe, timeline });
    const types = timeline.getEvents().map((event) => event.type);
    expect(types[0]).toBe("detectionStarted");
    expect(types).toContain("detectionCompleted");
  });
});
