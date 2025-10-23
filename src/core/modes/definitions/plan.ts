import type { ModeDefinition } from "../types";

export const planMode: ModeDefinition = {
  requires: {
    read: true,
    execute: true,
  },
};
