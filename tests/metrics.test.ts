import { describe, expect, it } from "vitest";
import { computeMetrics, quadraticWeightedKappa } from "../src/metrics";
import { assignSplits } from "../src/split";

describe("computeMetrics", () => {
  it("counts exact matches, near misses, big misses and direction", () => {
    const m = computeMetrics([
      { professorScore: 4, aiScore: 4 }, // exact
      { professorScore: 3, aiScore: 4 }, // 1 too high
      { professorScore: 1, aiScore: 4 }, // 3 too high
      { professorScore: 4, aiScore: 0 }, // 4 too low
    ]);
    expect(m).toMatchObject({ n: 4, exact: 1, withinOne: 2, offByTwoOrMore: 2, tooHigh: 2, tooLow: 1 });
    expect(m.meanError).toBeCloseTo((0 + 1 + 3 - 4) / 4);
  });

  it("counts a missing score as wrong and keeps it out of the other numbers", () => {
    const m = computeMetrics([
      { professorScore: 2, aiScore: 2 },
      { professorScore: 2, aiScore: null },
    ]);
    expect(m).toMatchObject({ n: 2, unscored: 1, exact: 1, withinOne: 1 });
  });
});

describe("quadraticWeightedKappa", () => {
  it("is 1 for perfect agreement", () => {
    const m = computeMetrics([0, 1, 2, 3, 4].map((s) => ({ professorScore: s, aiScore: s })));
    expect(m.kappa).toBeCloseTo(1);
  });

  it("is null when it cannot be worked out", () => {
    expect(quadraticWeightedKappa(Array.from({ length: 5 }, () => Array(5).fill(0)))).toBeNull();
  });
});

describe("assignSplits", () => {
  const answers = ["q1", "q2", "q3"].flatMap((q) =>
    Array.from({ length: 20 }, (_, i) => ({ id: `${q}-${i}`, questionId: q, answer: "", professorScore: i % 5 })),
  );

    it("splits every question 40/20/40 and gives the same split every time", () => {
    const first = assignSplits(answers);
    expect([...assignSplits([...answers].reverse())]).toEqual([...first]);
    for (const q of ["q1", "q2", "q3"]) {
      const count = (name: string) => answers.filter((a) => a.questionId === q && first.get(a.id) === name).length;
      expect([count("dev"), count("validation"), count("test")]).toEqual([8, 4, 8]);
    }
  });
});