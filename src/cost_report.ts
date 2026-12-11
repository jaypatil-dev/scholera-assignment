import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { summarizeCost, type CostRow } from "./cost";

// Prints one line per saved run, so versions of the grader can be compared side by side.
// Each run is named after its folder: runs/<change>/cost_speed.json is shown as "<change>".
// Usage: npm run cost -- runs/full_rubric/cost_speed.json runs/injection_defense/cost_speed.json
const files = process.argv.slice(2);
if (!files.length) {
  console.error("Usage: npm run cost -- <run.json> [<run.json> ...]");
  process.exit(1);
}

const cols = ["change", "n", "exact", "median s", "p95 s", "in tok", "out tok", "think tok", "$/grade", "$/1000"];
const lines: string[][] = [cols];
for (const file of files) {
  const rows: CostRow[] = JSON.parse(readFileSync(file, "utf8"));
  if (!rows.length || rows[0].ms === undefined) {
    console.error(`${file} has no timing data. Re-run it with the current eval script.`);
    process.exit(1);
  }
  const s = summarizeCost(rows);
  lines.push([
    basename(dirname(file)),
    String(s.n),
    `${s.exact}/${s.n}`,
    s.medianSeconds.toFixed(2),
    s.p95Seconds.toFixed(2),
    s.meanInputTokens.toFixed(0),
    s.meanOutputTokens.toFixed(0),
    s.meanThinkingTokens.toFixed(0),
    s.usdPerGrade.toFixed(5),
    s.usdPer1000Grades.toFixed(2),
  ]);
}

const widths = cols.map((_, i) => Math.max(...lines.map((l) => l[i].length)));
for (const l of lines) console.log(l.map((cell, i) => cell.padEnd(widths[i])).join("  "));
console.log("\nCost uses Gemini 3.5 Flash-Lite list prices. On the free tier the real charge is $0.");