import { readFileSync } from "node:fs";
import { loadAnswers } from "./data";
import { computeMetrics, type Metrics, type Scored } from "./metrics";
import { assignSplits } from "./split";

// Prints how well a results file matches the professor, overall, by question, and by split.
// Usage: npm run report -- runs/<change>/dev.json
const file = process.argv[2] ?? "results/latest.json";
const excludeAt = process.argv.indexOf("--exclude");
const excluded = new Set(excludeAt >= 0 ? process.argv[excludeAt + 1].split(",") : []);
const results: (Scored & { id: string; raw?: string })[] = (
  JSON.parse(readFileSync(file, "utf8")) as (Scored & { id: string; raw?: string })[]
).filter((r) => !excluded.has(r.id));


const show = process.argv.includes("--show");
const answers = loadAnswers();
const answerOf = new Map(answers.map((a) => [a.id, a.answer]));
const questionOf = new Map(answers.map((a) => [a.id, a.questionId]));
const splitOf = assignSplits(answers);

const pct = (part: number, whole: number) => (whole ? `${Math.round((100 * part) / whole)}%` : "-");

function line(label: string, m: Metrics): string {
  return [
    label.padEnd(10),
    `n=${m.n}`.padEnd(6),
    `exact ${m.exact}/${m.n} (${pct(m.exact, m.n)})`.padEnd(20),
    `within1 ${m.withinOne}/${m.n}`.padEnd(15),
    `off2+ ${m.offByTwoOrMore}`.padEnd(9),
    `high/low ${m.tooHigh}/${m.tooLow}`.padEnd(15),
    `bias ${m.meanError >= 0 ? "+" : ""}${m.meanError.toFixed(2)}`.padEnd(11),
    `MAE ${m.meanAbsError.toFixed(2)}`.padEnd(10),
    `kappa ${m.kappa === null ? "-" : m.kappa.toFixed(2)}`,
    m.unscored ? `  UNSCORED ${m.unscored}` : "",
  ].join(" ");
}

console.log(`Results: ${file}${excluded.size ? `   (leaving out ${[...excluded].join(", ")})` : ""}\n`);const all = computeMetrics(results);
console.log(line("ALL", all));
for (const split of ["dev", "validation", "test"] as const) {
  const rows = results.filter((r) => splitOf.get(r.id) === split);
  if (rows.length) console.log(line(split, computeMetrics(rows)));
}
console.log("");
for (const q of ["q1", "q2", "q3"]) {
  const rows = results.filter((r) => questionOf.get(r.id) === q);
  if (rows.length) console.log(line(q, computeMetrics(rows)));
}

console.log("\nConfusion matrix, ALL (rows: professor 0-4, columns: AI 0-4)");
all.confusion.forEach((row, i) => console.log(`  prof ${i}:  ${row.map((c) => String(c).padStart(3)).join(" ")}`));

// The AI's explanation is stored inside `raw` as JSON. Older runs stored plain text.
function explanationOf(raw: string | undefined): string {
  try {
    return JSON.parse(raw ?? "").explanation ?? raw ?? "";
  } catch {
    return raw ?? "";
  }
}

const wrong = results
  .filter((r) => r.aiScore === null || r.aiScore !== r.professorScore)
  .sort((a, b) => Math.abs((b.aiScore ?? -9) - b.professorScore) - Math.abs((a.aiScore ?? -9) - a.professorScore));

console.log(`\nDisagreements with the professor (${wrong.length}, biggest first):`);
for (const r of wrong) {
  console.log(`  ${r.id} (${questionOf.get(r.id)}, ${splitOf.get(r.id)}): professor ${r.professorScore}, AI ${r.aiScore ?? "none"}`);
  if (show) {
    console.log(`      answer: ${answerOf.get(r.id)}`);
    console.log(`      AI said: ${explanationOf(r.raw)}`);
  }
}