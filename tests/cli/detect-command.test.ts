import { describe, expect, it, vi } from "vitest";
import { adapterSpecs } from "../../src/adapters/detector";
import type { AdapterId, SystemProbe } from "../../src/adapters/types";
import { runDetectCommand } from "../../src/cli/commands/detect";
import { createEventTimeline } from "../../src/observability/events";

const detectedBinaries = new Map<AdapterId, string>([
  ["claude-code", "/usr/local/bin/claude-code"],
]);

const runResponses = new Map<
  string,
  { exitCode: number; stdout: string; stderr: string }
>([
  [
    "claude-code --version",
    { exitCode: 0, stdout: "claude-code 2.1.5", stderr: "" },
  ],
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

describe("runDetectCommand", () => {
  it("prints adapters in table format", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {
      // Mock implementation
    });
    const timeline = createEventTimeline();

    const adapters = await runDetectCommand({ probe, timeline });

    expect(adapters).toHaveLength(1);
    expect(logSpy).toHaveBeenCalled();
    logSpy.mockRestore();
  });

  it("prints JSON when requested", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {
      // Mock implementation
    });
    const timeline = createEventTimeline();

    await runDetectCommand({ probe, timeline, json: true });

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("claude-code"));
    logSpy.mockRestore();
  });
});
