import type { Reducer } from './types';

export const consolidateReducer: Reducer = ({ evaluations }) => {
  const allowed = evaluations.filter((evaluation) => evaluation.permitted);
  const blocked = evaluations.filter((evaluation) => !evaluation.permitted);

  return {
    reducerId: 'consolidate',
    summary: `Allowed ${allowed.length} adapters, blocked ${blocked.length}.`,
    details: {
      allowed: allowed.map((evaluation) => evaluation.adapter.id),
      blocked: blocked.map((evaluation) => ({
        id: evaluation.adapter.id,
        reason: evaluation.reason,
      })),
    },
  };
};
