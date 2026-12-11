import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadAnswers, loadQuestions } from "./data";
import { gradeAnswer } from "./grader";
import { gradeWithRetry, MIN_GAP_MS, sleep } from "./pace";
import { assignSplits } from "./split";
import { costUsd, takeStats } from "./usage";

// Grades the professor's labeled answers and saves the results after each one.
//   npm run eval                              all 60 answers
//   npm run eval -- --split dev               only the dev answers (what we tune on)
//   npm run eval -- --split validation        only the validation answers (to check a change)
//   npm run eval -- --split test              only the test answers (run this once, at the end)
//   npm run eval -- --out runs/my_change/dev.json   save somewhere else, to keep a run
//   npm run eval -- --grader src/other_grader.ts    grade with a different version of the grader
//   npm run eval -- --fresh                   start over (use after changing the grader)
// Re-running continues from the output file, so a crash doesn't lose work.
// Each row also records how long the grade took and what it cost (see usage.ts).

type Row = {
  id: string;
  professorScore: number;
  aiScore: number | null;
  raw: string;
  ms: number; // time spent inside the API call (waits for rate limits are not included)
  inputTokens: number;
  outputTokens: number; // includes thinking tokens
  thinkingTokens: number;
  costUsd: number;
};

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

const graderPath = flag("--grader");
const grade = graderPath
  ? ((await import(pathToFileURL(resolve(graderPath)).href)) as { gradeAnswer: typeof gradeAnswer }).gradeAnswer
  : gradeAnswer;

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

  takeStats(); // forget anything left over from an earlier answer
  const result = await gradeWithRetry(question, a.answer, grade);
  if (!result) {
    console.log(`\nStopped at ${a.id}. ${results.length} saved. Run again to resume.`);
    process.exit(1);
  }
  const stats = takeStats();
  results.push({
    id: a.id,
    professorScore: a.professorScore,
    aiScore: result.score,
    raw: result.raw,
    ms: Math.round(stats.ms),
    inputTokens: stats.inputTokens,
    outputTokens: stats.outputTokens,
    thinkingTokens: stats.thinkingTokens,
    costUsd: costUsd(stats),
  });
  writeFileSync(OUT, JSON.stringify(results, null, 2));
  process.stdout.write(".");
  await sleep(MIN_GAP_MS);
}

console.log(`\nGraded ${results.length} answers. Saved to ${OUT}`);