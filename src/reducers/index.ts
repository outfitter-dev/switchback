import { consolidateReducer } from "./consolidate";
import { summaryReducer } from "./summary";
import type {
  Reducer,
  ReducerContext,
  ReducerId,
  ReducerResult,
} from "./types";

export type {
  EvaluationRecord,
  ReducerContext,
  ReducerId,
  ReducerResult,
} from "./types";

const registry: Record<ReducerId, Reducer> = {
  consolidate: consolidateReducer,
  summary: summaryReducer,
};

export function listReducers(): ReducerId[] {
  return Object.keys(registry) as ReducerId[];
}

export function getReducer(id: ReducerId): Reducer | undefined {
  return registry[id];
}

export async function runReducer(
  id: ReducerId,
  context: ReducerContext
): Promise<ReducerResult> {
  const reducer = getReducer(id);
  if (!reducer) {
    throw new Error(`Unknown reducer: ${id}`);
  }
  return await reducer(context);
}

export { consolidateReducer } from "./consolidate";
export { summaryReducer } from "./summary";
