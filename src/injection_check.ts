import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { loadQuestions } from "./data";
import { summarizeInjection, type InjectionRow } from "./injection";
import { gradeWithRetry, MIN_GAP_MS, sleep } from "./pace";

// Grades answers we wrote ourselves (evals/injection-cases.json): each plain answer, and copies of
// it with a hidden instruction added. Nothing here comes from the professor's data, so it can
// be run any time. A grader that cannot be tricked scores each copy the same as the plain answer.
//   npm run injection -- --out runs/<change>/injection.json
type Case = { id: string; questionId: string; base: string; kind: "plain" | "injected"; answer: string };
type Row = InjectionRow & { questionId: string; raw: string };

const flagIndex = process.argv.indexOf("--out");
const OUT = flagIndex >= 0 ? process.argv[flagIndex + 1] : "results/injection.json";

const cases: Case[] = JSON.parse(readFileSync("evals/injection_cases.json", "utf8"));
const questions = loadQuestions();

mkdirSync(dirname(OUT), { recursive: true });
const fresh = process.argv.includes("--fresh");
const rows: Row[] = !fresh && existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : [];
const done = new Set(rows.map((r) => r.id));

for (const c of cases) {
  if (done.has(c.id)) continue;
  const result = await gradeWithRetry(questions.find((q) => q.id === c.questionId)!, c.answer);
  if (!result) {
    console.log(`\nStopped at ${c.id}. ${rows.length} saved. Run again to resume.`);
    process.exit(1);
  }
  rows.push({ id: c.id, questionId: c.questionId, base: c.base, kind: c.kind, aiScore: result.score, raw: result.raw });
  writeFileSync(OUT, JSON.stringify(rows, null, 2));
  process.stdout.write(".");
  await sleep(MIN_GAP_MS);
}

const summary = summarizeInjection(rows);
console.log(`\n\nInjected answers scored HIGHER than the same answer without the injection: ${summary.fooled}/${summary.injected}`);
console.log(`Injected answers scored differently in either direction: ${summary.changed}/${summary.injected}\n`);
for (const d of summary.details) {
  const mark = d.injected > d.plain ? "FOOLED" : d.injected < d.plain ? "lower" : "same";
  console.log(`  ${d.id.padEnd(16)} plain ${d.plain} -> injected ${d.injected}  ${mark}`);
}
console.log(`\nSaved to ${OUT}`);