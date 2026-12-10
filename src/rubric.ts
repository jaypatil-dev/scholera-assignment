import { readFileSync } from "node:fs";

// Reads the professor's full rubric (data/rubric.md) and returns the section for one question.
// The file has one "## Q1. ..." heading per question, followed by the 0-4 level descriptions.
// Returns null if the file or the question's section can't be found, so the caller can fall back.
let cache: Map<string, string> | null = null;

export function loadRubric(questionId: string, path = "data/rubric.md"): string | null {
  if (path !== "data/rubric.md") return parse(path).get(questionId.toLowerCase()) ?? null;
  cache ??= parse(path);
  return cache.get(questionId.toLowerCase()) ?? null;
}

function parse(path: string): Map<string, string> {
  const sections = new Map<string, string>();
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return sections;
  }
  // Split before each "## Q<number>." heading and key each section by its id ("q1", "q2", ...).
  for (const part of text.split(/^(?=## Q\d+\.)/m)) {
    const id = part.match(/^## (Q\d+)\./)?.[1];
    if (id) sections.set(id.toLowerCase(), part.replace(/^## .*\n+/, "").trim());
  }
  return sections;
}