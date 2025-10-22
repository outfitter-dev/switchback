import type { PresetDefinition } from './types';

export const defaultPresets: Record<string, PresetDefinition> = {
  ask: {
    name: 'Ask',
    description: 'General Q&A using read-only access.',
    prompt: '{instruction}',
    mode: 'ask',
    agents: ['claude'],
  },
  review: {
    name: 'Review',
    description: 'Request a code review summary.',
    prompt: 'Review the following changes and summarise findings.\n\n{instruction}',
    mode: 'plan',
    agents: ['claude', 'codex'],
    reports: ['summary'],
  },
  fix: {
    name: 'Fix',
    description: 'Plan and propose a fix for the described issue.',
    prompt: 'Identify the root cause and propose a fix for the following issue.\n\n{instruction}',
    mode: 'plan',
    agents: ['codex'],
  },
  refactor: {
    name: 'Refactor',
    description: 'Refactor the described code while keeping behaviour.',
    prompt:
      'Refactor the following code or subsystem while keeping behaviour unchanged.\n\n{instruction}',
    mode: 'plan',
    agents: ['codex'],
  },
  analyze: {
    name: 'Analyze',
    description: 'Provide deeper analysis or metrics for the code described.',
    prompt:
      'Analyze the following code or repository area and provide useful insights.\n\n{instruction}',
    mode: 'research',
    agents: ['claude'],
    reports: ['summary'],
  },
};
