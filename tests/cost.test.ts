import { describe, expect, it } from "vitest";
import { percentile, summarizeCost } from "../src/cost";

describe("percentile", () => {
  it("picks the nearest-rank value", () => {
    const xs = Array.from({ length: 20 }, (_, i) => i + 1); // 1..20
    expect(percentile(xs, 50)).toBe(10);
    expect(percentile(xs, 95)).toBe(19);
    expect(percentile([], 50)).toBe(0);
  });
});

describe("summarizeCost", () => {
  it("averages tokens and cost and counts exact matches", () => {
    const row = (ai: number | null, ms: number, costUsd: number) => ({
      professorScore: 3,
      aiScore: ai,
      ms,
      inputTokens: 100,
      outputTokens: 40,
      thinkingTokens: 10,
      costUsd,
    });
    const s = summarizeCost([row(3, 1000, 0.0002), row(2, 3000, 0.0004)]);
    expect(s).toMatchObject({ n: 2, exact: 1, meanInputTokens: 100, meanOutputTokens: 40, meanThinkingTokens: 10 });
    expect(s.usdPerGrade).toBeCloseTo(0.0003);
    expect(s.usdPer1000Grades).toBeCloseTo(0.3);
    expect(s.medianSeconds).toBe(1);
    expect(s.p95Seconds).toBe(3);
  });
});