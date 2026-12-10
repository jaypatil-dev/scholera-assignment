import { describe, expect, it, vi } from "vitest";

// Swap the real model call for a fake reply so tests don't need an API key.
// Everything else in "ai" (like Output) stays real.
vi.mock("ai", async (importOriginal) => ({
  ...(await importOriginal<typeof import("ai")>()),
  generateText: vi.fn(async () => ({ output: { score: 3, explanation: "covers hashing but not collisions." } })),
}));

const { generateText } = await import("ai");
const { gradeAnswer, gradeSchema } = await import("../src/grader");

const question = { id: "q1", text: "Why is a hash table lookup usually fast?", rubricSummary: "hashing, collisions" };

describe("gradeAnswer", () => {
  it("reads the score from the model's structured reply", async () => {
    const result = await gradeAnswer(question, "some answer");
    expect(result.score).toBe(3);
  });

  it("returns a null score when the model never returns a valid reply", async () => {
    vi.mocked(generateText).mockClear();
    vi.mocked(generateText).mockRejectedValue(new Error("bad json"));
    const result = await gradeAnswer(question, "some answer");
    expect(result.score).toBeNull();
    expect(generateText).toHaveBeenCalledTimes(2); // it retries once
  });
});

describe("gradeSchema", () => {
  it("accepts whole numbers from 0 to 4", () => {
    for (const score of [0, 1, 2, 3, 4]) {
      expect(gradeSchema.safeParse({ score, explanation: "ok" }).success).toBe(true);
    }
  });

  it("rejects scores outside 0-4 and fractions", () => {
    for (const score of [-1, 5, 2.5]) {
      expect(gradeSchema.safeParse({ score, explanation: "no" }).success).toBe(false);
    }
  });
});