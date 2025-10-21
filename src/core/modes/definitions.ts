import type { ModeDefinition, ModeId } from './types';

export const MODE_DEFINITIONS: Record<ModeId, ModeDefinition> = {
  read: {
    requires: {
      read: true,
    },
  },
  ask: {
    requires: {
      read: true,
    },
  },
  plan: {
    requires: {
      read: true,
      execute: true,
    },
  },
  apply: {
    requires: {
      execute: true,
      write: true,
    },
  },
  research: {
    requires: {
      execute: true,
      write: true,
      network: true,
    },
  },
};
