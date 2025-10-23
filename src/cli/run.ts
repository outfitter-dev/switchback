import { runDetectCommand } from './commands/detect';
import { runReviewCommand } from './commands/review';
import { runExecCommand } from './commands/exec';
import { canonicalizeAdapterIds } from './utils/adapters';
import { parseReportList } from './utils/reports';
import { toCanonicalMode } from './utils/modes';

interface ParsedArgs {
  command: string | null;
  flags: Record<string, string | string[] | boolean>;
  rest: string[];
}

function parseArgs(argv: string[]): ParsedArgs {
  const flags: Record<string, string | string[] | boolean> = {};
  const rest: string[] = [];
  let command: string | null = null;

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (typeof token !== 'string') {
      continue;
    }

    if (token.startsWith('--')) {
      const flagBody = token.slice(2);
      const eqIndex = flagBody.indexOf('=');

      let key: string;
      let value: string | boolean = true;

      if (eqIndex !== -1) {
        key = flagBody.slice(0, eqIndex);
        value = flagBody.slice(eqIndex + 1);
      } else {
        key = flagBody;
        const next = argv[i + 1];
        if (typeof next === 'string' && !next.startsWith('--')) {
          value = next;
          i += 1;
        }
      }

      const existing = flags[key];
      if (typeof value === 'boolean') {
        flags[key] = value;
      } else if (existing === undefined) {
        flags[key] = value;
      } else if (Array.isArray(existing)) {
        existing.push(value);
      } else if (typeof existing === 'string') {
        flags[key] = [existing, value];
      } else {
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

function getFlagValues(
  flags: Record<string, string | string[] | boolean>,
  key: string
): string[] | undefined {
  const value = flags[key];
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') return [value];
  return undefined;
}

function printHelp(): void {
  console.log(`Usage: sb <command> [options]

Commands:
  detect        Detect installed agent CLIs
    --json      Output results as JSON

  review        Evaluate adapters for a given mode
    --mode <id>         Mode to evaluate (read|ask|plan|edit|research)
    --json              Output results as JSON
    --agent <id[,id]>   Comma-separated list of adapter IDs to include
    --report <type[,type]>   Generate reports (summary, combine)

  exec <preset> [instruction]
                 Execute a preset prompt configuration
    --json      Output resolved configuration as JSON

  ask [instruction]
  fix [instruction]
  analyze [instruction]
  refactor [instruction]
                 Convenience aliases for common presets

Global:
  --help        Show this message
  --version     Print package version`);
}

async function runDetect(flags: Record<string, string | string[] | boolean>) {
  const json = Boolean(flags.json);
  await runDetectCommand({ json });
}

async function runReview(flags: Record<string, string | string[] | boolean>) {
  const json = Boolean(flags.json);
  const mode = toCanonicalMode(typeof flags.mode === 'string' ? flags.mode : undefined);
  const agentValues = getFlagValues(flags, 'agent');
  const canonicalAgents = canonicalizeAdapterIds(agentValues);
  const reports = parseReportList(getFlagValues(flags, 'report'));
  const reduceValues = parseReportList(getFlagValues(flags, 'reduce'));

  await runReviewCommand({
    mode,
    json,
    reduce: reports ? undefined : reduceValues?.[0],
    reports,
    agents: canonicalAgents,
  });
}

async function runExec(
  presetId: string,
  instruction: string,
  flags: Record<string, string | string[] | boolean>
) {
  const json = Boolean(flags.json);
  await runExecCommand({ presetId, instruction, json });
}

const presetAliases: Record<string, string> = {
  ask: 'ask',
  fix: 'fix',
  analyze: 'analyze',
  refactor: 'refactor',
};

export async function runCli(argv: string[]): Promise<void> {
  const { command, flags, rest } = parseArgs(argv);

  if (flags.version) {
    const pkg = await Bun.file(new URL('../../package.json', import.meta.url)).json();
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
    case 'exec': {
      const [presetId, ...instructionParts] = rest;
      if (!presetId) {
        console.error('Missing preset name.');
        printHelp();
        process.exitCode = 1;
        return;
      }
      const instruction = instructionParts.join(' ');
      await runExec(presetId, instruction, flags);
      break;
    }
    default: {
      const presetId = presetAliases[command];
      if (presetId) {
        const instruction = rest.join(' ');
        await runExec(presetId, instruction, flags);
        break;
      }
      console.error(`Unknown command: ${command}`);
      printHelp();
      process.exitCode = 1;
    }
  }
}
