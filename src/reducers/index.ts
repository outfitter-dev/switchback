import { consolidateReducer } from './consolidate';
import { summaryReducer } from './summary';
import type { Reducer, ReducerId, ReducerResult, ReducerContext } from './types';
export type { ReducerId, ReducerResult, ReducerContext, EvaluationRecord } from './types';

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

export async function runReducer(id: ReducerId, context: ReducerContext): Promise<ReducerResult> {
  const reducer = getReducer(id);
  if (!reducer) {
    throw new Error(`Unknown reducer: ${id}`);
  }
  return reducer(context);
}

export { consolidateReducer, summaryReducer };
