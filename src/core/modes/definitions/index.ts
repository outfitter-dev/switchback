import type { ModeDefinition, ModeId } from "../types";
import { applyMode } from "./apply";
import { askMode } from "./ask";
import { planMode } from "./plan";
import { readMode } from "./read";
import { researchMode } from "./research";

export const MODE_DEFINITIONS = {
  read: readMode,
  ask: askMode,
  plan: planMode,
  apply: applyMode,
  research: researchMode,
} satisfies Record<ModeId, ModeDefinition>;

export { applyMode } from "./apply";
export { askMode } from "./ask";
export { planMode } from "./plan";
export { readMode } from "./read";
export { researchMode } from "./research";
