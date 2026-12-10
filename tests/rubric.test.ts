import { describe, expect, it } from "vitest";
import { loadRubric } from "../src/rubric";

describe("loadRubric", () => {
  it("returns the full 0-4 levels for each question in data/rubric.md", () => {
    expect(loadRubric("q1")).toContain("collisions");
    expect(loadRubric("q2")).toContain("no fast access by index");
    expect(loadRubric("q3")).toContain("move closer");
    for (const id of ["q1", "q2", "q3"]) {
      const rubric = loadRubric(id)!;
      for (const level of [4, 3, 2, 1, 0]) expect(rubric).toContain(`**${level}:**`);
    }
  });

  it("keeps each question's rubric separate", () => {
    expect(loadRubric("q1")).not.toContain("linked list");
    expect(loadRubric("q2")).not.toContain("hash");
  });

  it("returns null for an unknown question or a missing file", () => {
    expect(loadRubric("q9")).toBeNull();
    expect(loadRubric("q1", "data/does-not-exist.md")).toBeNull();
  });
});