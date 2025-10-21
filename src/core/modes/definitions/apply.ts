import type { ModeDefinition } from '../types';

export const applyMode: ModeDefinition = {
  requires: {
    execute: true,
    write: true,
  },
};
