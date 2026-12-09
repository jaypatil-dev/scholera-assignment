import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { loadAnswers, loadQuestions } from "./data";
import { gradeAnswer } from "./grader";

// Grades every answer and saves the results after each one.
// The free tier allows about 15 requests per minute, so we pace the calls.
// Re-running continues from results/latest.json.
// after changing the grader, so old results are not mixed with new ones.
const MIN_GAP_MS = 4500;
const RETRY_WAIT_MS = 30_000;
const MAX_TRIES = 4;
const OUT = "results/latest.json";

type Row = { id: string; professorScore: number; aiScore: number | null; raw: string };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const questions = loadQuestions();
const answers = loadAnswers();

mkdirSync("results", { recursive: true });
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
    } catch (err) {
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