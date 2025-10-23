import type { Reducer } from "./types";

export const summaryReducer: Reducer = ({ evaluations }) => {
  const allowed = evaluations.filter((evaluation) => evaluation.permitted);
  const blocked = evaluations.filter((evaluation) => !evaluation.permitted);

  const fragments: string[] = [];
  if (allowed.length > 0) {
    fragments.push(
      `Allowed: ${allowed.map((evaluation) => evaluation.adapter.id).join(", ")}`
    );
  }
  if (blocked.length > 0) {
    const reasons = blocked
      .map(
        (evaluation) =>
          `${evaluation.adapter.id} (${evaluation.reason ?? "unknown"})`
      )
      .join(", ");
    fragments.push(`Blocked: ${reasons}`);
  }

  const summary =
    fragments.length > 0 ? fragments.join("; ") : "No adapters evaluated.";

  return {
    reducerId: "summary",
    summary,
    details: {
      allowed: allowed.map((evaluation) => evaluation.adapter.id),
      blocked: blocked.map((evaluation) => ({
        id: evaluation.adapter.id,
        reason: evaluation.reason,
      })),
    },
  };
};
