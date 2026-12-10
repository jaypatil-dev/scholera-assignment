// How well do the AI's scores match the professor's? All scores are whole numbers 0-4.
// A score of null means the grader could not produce a valid score.

export type Scored = { professorScore: number; aiScore: number | null };

export type Metrics = {
  n: number;
  unscored: number; // the grader returned no valid score
  exact: number; // AI score equals the professor's (an unscored answer counts as wrong)
  withinOne: number; // AI score is off by at most 1 point (unscored counts as wrong)
  offByTwoOrMore: number; // the errors a student would actually argue about
  tooHigh: number;
  tooLow: number;
  meanError: number; // average of (AI - professor). Above 0 means too generous.
  meanAbsError: number;
  kappa: number | null; // quadratic weighted kappa: 1 is perfect, 0 is no better than chance
  confusion: number[][]; // confusion[professor][ai]
};

export function computeMetrics(rows: Scored[]): Metrics {
  const scored = rows.filter((r): r is { professorScore: number; aiScore: number } => r.aiScore !== null);
  const diffs = scored.map((r) => r.aiScore - r.professorScore);

  const confusion = Array.from({ length: 5 }, () => Array(5).fill(0));
  for (const r of scored) confusion[r.professorScore][r.aiScore]++;

  return {
    n: rows.length,
    unscored: rows.length - scored.length,
    exact: diffs.filter((d) => d === 0).length,
    withinOne: diffs.filter((d) => Math.abs(d) <= 1).length,
    offByTwoOrMore: diffs.filter((d) => Math.abs(d) >= 2).length,
    tooHigh: diffs.filter((d) => d > 0).length,
    tooLow: diffs.filter((d) => d < 0).length,
    meanError: scored.length ? diffs.reduce((a, b) => a + b, 0) / scored.length : 0,
    meanAbsError: scored.length ? diffs.reduce((a, b) => a + Math.abs(b), 0) / scored.length : 0,
    kappa: quadraticWeightedKappa(confusion),
    confusion,
  };
}

// Kappa compares the real agreement with the agreement you'd get by luck, and punishes
// big misses more than small ones. Returns null when it can't be worked out
// (for example when everyone gave the same score).
export function quadraticWeightedKappa(confusion: number[][]): number | null {
  const k = confusion.length;
  const total = confusion.flat().reduce((a, b) => a + b, 0);
  if (total === 0) return null;
  const rowSums = confusion.map((row) => row.reduce((a, b) => a + b, 0));
  const colSums = confusion[0].map((_, j) => confusion.reduce((a, row) => a + row[j], 0));

  let observed = 0;
  let expected = 0;
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      const weight = (i - j) ** 2 / (k - 1) ** 2;
      observed += weight * confusion[i][j];
      expected += (weight * rowSums[i] * colSums[j]) / total;
    }
  }
  return expected === 0 ? null : 1 - observed / expected;
}