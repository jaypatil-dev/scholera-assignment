import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { loadAnswers, loadQuestions } from "./data";
import { gradeWithRetry, MIN_GAP_MS, sleep } from "./pace";
import { assignSplits } from "./split";

// Grades the professor's labeled answers and saves the results after each one.
//   npm run eval                              all 60 answers
//   npm run eval -- --split dev               only the dev answers (what we tune on)
//   npm run eval -- --split validation        only the validation answers (to check a change)
//   npm run eval -- --split test              only the test answers (run this once, at the end)
//   npm run eval -- --out runs/my_change/dev.json   save somewhere else, to keep a run
//   npm run eval -- --fresh                   start over (use after changing the grader)
// Re-running continues from the output file, so a crash doesn't lose work.

type Row = { id: string; professorScore: number; aiScore: number | null; raw: string };

const flag = (name: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const OUT = flag("--out") ?? "results/latest.json";
const splitArg = flag("--split");
if (splitArg && !["dev", "validation", "test"].includes(splitArg)) {
  console.error('--split must be "dev", "validation" or "test"');
  process.exit(1);
}

const questions = loadQuestions();
const splits = assignSplits(loadAnswers());
const answers = loadAnswers().filter((a) => !splitArg || splits.get(a.id) === splitArg);

mkdirSync(dirname(OUT), { recursive: true });
const fresh = process.argv.includes("--fresh");
const results: Row[] = !fresh && existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : [];
const done = new Set(results.map((r) => r.id));

for (const a of answers) {
  if (done.has(a.id)) continue;
  const question = questions.find((q) => q.id === a.questionId)!;

  const result = await gradeWithRetry(question, a.answer);
  if (!result) {
    console.log(`\nStopped at ${a.id}. ${results.length} saved. Run again to resume.`);
    process.exit(1);
  }
  results.push({ id: a.id, professorScore: a.professorScore, aiScore: result.score, raw: result.raw });
  writeFileSync(OUT, JSON.stringify(results, null, 2));
  process.stdout.write(".");
  await sleep(MIN_GAP_MS);
}

console.log(`\nGraded ${results.length} answers. Saved to ${OUT}`);