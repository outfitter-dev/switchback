import chalk from 'chalk';

import type { DetectionOptions } from '../../adapters/types';
import { detectAdapters } from '../../adapters/detector';
import { enforceMode, ModeViolationError } from '../../core/modes/permissions';
import type { ModeId } from '../../core/modes';
import { loadPreset } from '../presets';
import type { ResolvedPreset } from '../presets';
import { canonicalizeAdapterIds, displayAdapterIds, toDisplayAdapterId } from '../utils/adapters';
import { toDisplayMode } from '../utils/modes';

interface ExecCommandOptions {
  presetId: string;
  instruction?: string;
  json?: boolean;
  cwd?: string;
  probe?: DetectionOptions['probe'];
}

interface BlockedAgent {
  id: string;
  reason: string;
}

export interface ExecCommandResult {
  preset: ResolvedPreset;
  mode: ModeId;
  prompt: string;
  allowedAgents: string[];
  blockedAgents: BlockedAgent[];
}

function formatPrompt(template: string, instruction: string): string {
  if (template.includes('{instruction}')) {
    return template.replace('{instruction}', instruction);
  }

  if (!instruction) return template;
  if (!template) return instruction;
  return `${template}\n\n${instruction}`;
}

function formatBlockedReason(reason?: string): string {
  return reason ?? 'blocked by mode policy';
}

export async function runExecCommand(options: ExecCommandOptions): Promise<ExecCommandResult> {
  const preset = await loadPreset(options.presetId, { cwd: options.cwd });
  const instruction = options.instruction ?? '';
  const prompt = formatPrompt(preset.prompt, instruction);
  const mode = preset.mode;

  const adapters = await detectAdapters({ probe: options.probe });
  const targetAgents = canonicalizeAdapterIds(preset.agents) ?? [];
  const targetedAdapters = targetAgents.length
    ? adapters.filter((adapter) => targetAgents.includes(adapter.id))
    : adapters;

  const evaluations = targetedAdapters.map((adapter) => {
    try {
      enforceMode(adapter, mode);
      return { adapter, permitted: true as const };
    } catch (error) {
      if (error instanceof ModeViolationError) {
        const reason = error.violations
          .map((violation) => `${violation.capability} ${violation.type}`)
          .join(', ');
        return { adapter, permitted: false as const, reason };
      }
      throw error;
    }
  });

  const allowedCanonical = evaluations
    .filter((entry) => entry.permitted)
    .map((entry) => entry.adapter.id);
  const blockedCanonical = evaluations
    .filter((entry) => !entry.permitted)
    .map((entry) => ({ id: entry.adapter.id, reason: formatBlockedReason(entry.reason) }));

  const allowedAgents = displayAdapterIds(allowedCanonical);
  const blockedAgents: BlockedAgent[] = blockedCanonical.map((entry) => ({
    id: toDisplayAdapterId(entry.id),
    reason: entry.reason,
  }));

  const result: ExecCommandResult = {
    preset,
    mode,
    prompt,
    allowedAgents,
    blockedAgents,
  };

  if (options.json) {
    console.log(
      JSON.stringify(
        {
          preset: {
            id: preset.id,
            name: preset.name,
            description: preset.description,
          },
          mode,
          prompt,
          allowedAgents,
          blockedAgents,
          reports: preset.reports,
        },
        null,
        2
      )
    );
    return result;
  }

  console.log(chalk.bold(`${preset.name} (${preset.id})`));
  if (preset.description) {
    console.log(chalk.dim(preset.description));
  }
  console.log('');

  console.log(`${chalk.bold('Mode:')} ${toDisplayMode(mode)}`);
  console.log(
    `${chalk.bold('Agents:')} ${
      allowedAgents.length > 0 ? allowedAgents.join(', ') : chalk.dim('none available')
    }`
  );
  if (blockedAgents.length > 0) {
    for (const blocked of blockedAgents) {
      console.error(chalk.yellow(`⚠️  ${blocked.id} blocked: ${blocked.reason}`));
    }
  }
  if (preset.reports.length > 0) {
    console.log(`${chalk.bold('Reports:')} ${preset.reports.join(', ')}`);
  }

  if (prompt.trim().length > 0) {
    console.log('');
    console.log(chalk.bold('Prompt:'));
    console.log(prompt);
  }

  return result;
}
