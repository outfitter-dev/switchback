#!/usr/bin/env bun
// @ts-nocheck

import { runDetectCommand } from '../src/cli/commands/detect';
import { runReviewCommand } from '../src/cli/commands/review';
import type { ModeId } from '../src/core/modes';
import type { ReducerId } from '../src/reducers';

interface ParsedArgs {
  command: string | null;
  flags: Record<string, string | boolean>;
  rest: string[];
}

function parseArgs(argv: string[]): ParsedArgs {
  const flags: Record<string, string | boolean> = {};
  const rest: string[] = [];
  let command: string | null = null;

  for (const token of argv) {
    if (token.startsWith('--')) {
      const flagBody = token.slice(2);
      const eqIndex = flagBody.indexOf('=');
      if (eqIndex === -1) {
        flags[flagBody] = true;
      } else {
        const key = flagBody.slice(0, eqIndex);
        const value = flagBody.slice(eqIndex + 1);
        flags[key] = value;
      }
      continue;
    }

    if (command === null) {
      command = token;
      continue;
    }

    rest.push(token);
  }

  return { command, flags, rest };
}

function printHelp(): void {
  console.log(`Usage: sx <command> [options]

Commands:
  detect        Detect installed agent CLIs
    --json      Output results as JSON

  review        Evaluate adapters for a given mode
    --mode=<id>         Mode to evaluate (read|ask|plan|apply|research)
    --json              Output results as JSON
    --agents=a,b        Comma-separated list of adapter IDs to include
    --reduce=<id>       Run reducer (consolidate|summary)

Global:
  --help        Show this message
  --version     Print package version`);
}

async function runDetect(flags: Record<string, string | boolean>) {
  const json = Boolean(flags.json);
  await runDetectCommand({ json });
}

async function runReview(flags: Record<string, string | boolean>) {
  const json = Boolean(flags.json);
  const mode = typeof flags.mode === 'string' ? (flags.mode as ModeId) : undefined;
  const reduce = typeof flags.reduce === 'string' ? (flags.reduce as ReducerId) : undefined;
  const agents =
    typeof flags.agents === 'string'
      ? flags.agents
          .split(',')
          .map((entry) => entry.trim())
          .filter(Boolean)
      : undefined;

  await runReviewCommand({
    mode,
    json,
    reduce,
    agents,
  });
}

async function main(): Promise<void> {
  const { command, flags } = parseArgs(Bun.argv.slice(2));

  if (flags.version) {
    const pkg = await Bun.file(new URL('../package.json', import.meta.url)).json();
    console.log(pkg.version ?? '0.0.0');
    return;
  }

  if (flags.help || !command) {
    printHelp();
    return;
  }

  switch (command) {
    case 'detect':
      await runDetect(flags);
      break;
    case 'review':
      await runReview(flags);
      break;
    default:
      console.error(`Unknown command: ${command}`);
      printHelp();
      process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
