import type { AdapterSummary } from "../adapters/types";

export type ReducerId = "consolidate" | "summary";

export type EvaluationRecord = {
  adapter: AdapterSummary;
  permitted: boolean;
  reason?: string;
};

export type ReducerContext = {
  evaluations: EvaluationRecord[];
  adapters: AdapterSummary[];
};

export type ReducerResult = {
  reducerId: ReducerId;
  summary: string;
  details?: unknown;
};

export type Reducer = (
  context: ReducerContext
) => ReducerResult | Promise<ReducerResult>;
