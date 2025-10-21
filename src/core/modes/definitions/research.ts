import type { ModeDefinition } from '../types';

export const researchMode: ModeDefinition = {
  requires: {
    execute: true,
    write: true,
    network: true,
  },
};
