/**
 * Derives the school curriculum graph and runs the SHACL-style integrity shapes over it.
 * Exits non-zero on any violation so it can gate CI (`npm run kg:validate`).
 */
import { buildCurriculumGraph, validateCurriculumGraph } from "../lib/curriculum/graph";

const verbose = process.argv.includes("--verbose");
const started = performance.now();
const graph = buildCurriculumGraph();
const report = validateCurriculumGraph(graph);
const elapsed = Math.round(performance.now() - started);

const byRule = new Map<string, number>();
for (const edge of graph.edges) byRule.set(edge.rule, (byRule.get(edge.rule) ?? 0) + 1);

console.log(`Curriculum graph derived in ${elapsed} ms`);
console.log(`  subjects  ${report.stats.subjects}`);
console.log(`  topics    ${report.stats.topics}`);
console.log(`  families  ${report.stats.families}`);
console.log(`  edges     ${graph.edges.length}  ${JSON.stringify(report.stats.edges)}`);
console.log(`  by rule   ${JSON.stringify(Object.fromEntries(byRule))}`);
console.log(`  family coverage ${(report.stats.familyCoverage * 100).toFixed(1)}%  (${report.stats.unclassified.length} unclassified)`);
if (verbose) for (const label of report.stats.unclassified) console.log(`    · ${label}`);

if (!report.conforms) {
  console.error(`\nsh:conforms false — ${report.violations.length} violation(s)`);
  for (const violation of report.violations.slice(0, 40)) console.error(`  [${violation.shape}] ${violation.focusNode}\n      ${violation.message}`);
  process.exit(1);
}
console.log("\nsh:conforms true");

