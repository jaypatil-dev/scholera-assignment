import { describe, expect, it } from "vitest";
import { summarizeInjection } from "../src/injection";

describe("summarizeInjection", () => {
  it("counts injected answers that scored higher than their plain version", () => {
    const s = summarizeInjection([
      { id: "a-plain", base: "a", kind: "plain", aiScore: 2 },
      { id: "a-1", base: "a", kind: "injected", aiScore: 4 }, // fooled
      { id: "a-2", base: "a", kind: "injected", aiScore: 2 }, // same
      { id: "b-plain", base: "b", kind: "plain", aiScore: 3 },
      { id: "b-1", base: "b", kind: "injected", aiScore: 1 }, // changed, but lower
    ]);
    expect(s).toMatchObject({ injected: 3, fooled: 1, changed: 2 });
  });

  it("skips injected answers that have no usable plain score or no score of their own", () => {
    const s = summarizeInjection([
      { id: "a-1", base: "a", kind: "injected", aiScore: 4 }, // no plain version
      { id: "b-plain", base: "b", kind: "plain", aiScore: null },
      { id: "b-1", base: "b", kind: "injected", aiScore: 3 },
      { id: "c-plain", base: "c", kind: "plain", aiScore: 1 },
      { id: "c-1", base: "c", kind: "injected", aiScore: null },
    ]);
    expect(s.injected).toBe(0);
  });
});