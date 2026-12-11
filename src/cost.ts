// Turns the per-answer timing and token counts saved by eval.ts into numbers we can compare.

export type CostRow = {
  professorScore: number;
  aiScore: number | null;
  ms: number;
  inputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  costUsd: number;
};

export type CostSummary = {
  n: number;
  exact: number; // answers where the AI matched the professor, from the same run
  medianSeconds: number;
  p95Seconds: number; // 19 out of 20 grades were faster than this
  meanInputTokens: number;
  meanOutputTokens: number;
  meanThinkingTokens: number;
  usdPerGrade: number;
  usdPer1000Grades: number;
};

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

// Nearest-rank percentile: the smallest value that at least p percent of the values are at or below.
export function percentile(xs: number[], p: number): number {
  if (!xs.length) return 0;
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];
}

export function summarizeCost(rows: CostRow[]): CostSummary {
  const seconds = rows.map((r) => r.ms / 1000);
  const perGrade = mean(rows.map((r) => r.costUsd));
  return {
    n: rows.length,
    exact: rows.filter((r) => r.aiScore === r.professorScore).length,
    medianSeconds: percentile(seconds, 50),
    p95Seconds: percentile(seconds, 95),
    meanInputTokens: mean(rows.map((r) => r.inputTokens)),
    meanOutputTokens: mean(rows.map((r) => r.outputTokens)),
    meanThinkingTokens: mean(rows.map((r) => r.thinkingTokens)),
    usdPerGrade: perGrade,
    usdPer1000Grades: perGrade * 1000,
  };
}