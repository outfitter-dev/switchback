import type { AdapterSummary } from '../adapters/types';

export type ReducerId = 'consolidate' | 'summary';

export interface EvaluationRecord {
  adapter: AdapterSummary;
  permitted: boolean;
  reason?: string;
}

export interface ReducerContext {
  evaluations: EvaluationRecord[];
  adapters: AdapterSummary[];
}

export interface ReducerResult {
  reducerId: ReducerId;
  summary: string;
  details?: unknown;
}

export type Reducer = (context: ReducerContext) => ReducerResult | Promise<ReducerResult>;
