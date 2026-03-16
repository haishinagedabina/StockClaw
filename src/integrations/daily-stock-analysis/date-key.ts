export function normalizeTradingDateKey(value: string): string {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new Error(`Invalid trading date '${value}'. Expected YYYY-MM-DD.`);
  }
  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== trimmed) {
    throw new Error(`Invalid trading date '${value}'. Expected a real calendar date.`);
  }
  return trimmed;
}

export function isMissingRuntimeArtifactError(error: unknown): boolean {
  return error instanceof Error && /missing shared runtime file|missing stock_research_packets directory/i.test(error.message);
}
