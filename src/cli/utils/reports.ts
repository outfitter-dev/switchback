import type { ReducerId } from '../../reducers';

const reportAliasMap: Record<string, ReducerId> = {
  summary: 'summary',
  combine: 'consolidate',
  consolidated: 'consolidate',
  consolidate: 'consolidate',
};

export function toReducerId(report: string): ReducerId | undefined {
  const key = report.toLowerCase().trim();
  return reportAliasMap[key] ?? (key as ReducerId);
}

export function parseReportList(value?: string | string[] | null): ReducerId[] | undefined {
  if (!value) return undefined;
  const values = Array.isArray(value) ? value : value.split(',');
  const mapped = values
    .map((entry) => toReducerId(entry))
    .filter((entry): entry is ReducerId => Boolean(entry));
  if (mapped.length === 0) return undefined;
  return Array.from(new Set(mapped));
}
