import type { CommandResult, SystemProbe } from "./types";

async function readStream(
  stream: ReadableStream<Uint8Array> | null
): Promise<string> {
  if (!stream) {
    return "";
  }
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  while (true) {
    const result = await reader.read();
    if (result.done) {
      break;
    }
    chunks.push(result.value);
  }
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)))
    .toString("utf8")
    .trim();
}

async function runCommand(
  command: string[],
  options?: { cwd?: string }
): Promise<CommandResult> {
  const bunRuntime = globalThis.Bun;
  if (!bunRuntime) {
    throw new Error("defaultSystemProbe requires Bun runtime");
  }

  const process = bunRuntime.spawn({
    cmd: command,
    cwd: options?.cwd,
    stdout: "pipe",
    stderr: "pipe",
  });

  const [stdout, stderr] = await Promise.all([
    readStream(process.stdout),
    readStream(process.stderr),
  ]);

  const exitCode = await process.exited;
  return { exitCode, stdout, stderr };
}

export const defaultSystemProbe: SystemProbe = {
  which(command: string) {
    const bunRuntime = globalThis.Bun;
    if (!bunRuntime) {
      throw new Error("defaultSystemProbe requires Bun runtime");
    }
    return Promise.resolve(bunRuntime.which(command));
  },
  run(command: string[], options) {
    return runCommand(command, options);
  },
};
