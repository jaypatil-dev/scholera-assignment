import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { loadAnswers, loadQuestions } from "./data";
import { gradeAnswer } from "./grader";
import { assignSplits } from "./split";

// Grades answers and saves the results after each one.
//   npm run eval                              all 60 answers
//   npm run eval -- --split dev               only the dev half (what we tune on)
//   npm run eval -- --split dev               only the dev answers (what we tune on)
//   npm run eval -- --split validation        only the validation answers (to check a change)
//   npm run eval -- --split test              only the test answers (run this once, at the end)
//   npm run eval -- --out results/step1.json  save somewhere else, to keep a run
//   npm run eval -- --fresh                   start over (use after changing the grader)

// The free tier allows about 15 requests per minute, so we pace the calls.
// Re-running continues from the output file, so a crash doesn't lose work.
const MIN_GAP_MS = 4500;
const RETRY_WAIT_MS = 30_000;
const MAX_TRIES = 4;

type Row = { id: string; professorScore: number; aiScore: number | null; raw: string };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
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

  for (let attempt = 1; ; attempt++) {
    try {
      const result = await gradeAnswer(question, a.answer);
      results.push({ id: a.id, professorScore: a.professorScore, aiScore: result.score, raw: result.raw });
      writeFileSync(OUT, JSON.stringify(results, null, 2));
      process.stdout.write(".");
      break;
    } catch {
      if (attempt >= MAX_TRIES) {
        console.log(`\nStopped at ${a.id} after ${MAX_TRIES} tries. ${results.length} saved. Run again to resume.`);
        process.exit(1);
      }
      process.stdout.write("w");
      await sleep(RETRY_WAIT_MS);
    }
  }
  await sleep(MIN_GAP_MS);
}

console.log(`\nGraded ${results.length} answers. Saved to ${OUT}`);