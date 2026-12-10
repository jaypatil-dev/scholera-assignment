import { readFileSync } from "node:fs";
import { loadAnswers } from "./data";
import { computeMetrics, type Metrics, type Scored } from "./metrics";
import { assignSplits } from "./split";

// Prints how well a results file matches the professor, overall, by question, and by split.
// Usage: npm run report -- results/latest.json
// TO get the overall report 
const file = process.argv[2] ?? "results/latest.json";
const results: (Scored & { id: string })[] = JSON.parse(readFileSync(file, "utf8"));

const answers = loadAnswers();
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

console.log(`Results: ${file}\n`);
const all = computeMetrics(results);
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

console.log("\nBiggest misses (off by 2 or more):");
for (const r of results) {
  if (r.aiScore !== null && Math.abs(r.aiScore - r.professorScore) >= 2) {
    console.log(`  ${r.id} (${questionOf.get(r.id)}, ${splitOf.get(r.id)}): professor ${r.professorScore}, AI ${r.aiScore}`);
  }
}