// Token-efficiency benchmark for the "Do More With Fewer Tokens" theme.
//
// Baseline: every question is answered with the whole notes corpus, every saved memory and the
// session history stuffed into the writer's context (what an agent without shared retrieval does).
// Meko: the same question is answered from only the slice that context_search and memory_search return.
// Both runs use the same questions and the same writer, so answer quality can be compared.
//
// Usage: node scripts/benchmark.mjs [--base http://127.0.0.1:4180]

import { writeFile, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const baseArg = process.argv.indexOf("--base");
const BASE = baseArg > 0 ? process.argv[baseArg + 1] : process.env.APP_URL || "http://127.0.0.1:4180";

// 12 questions over the sample notes, including 4 repeats asked in a later session.
const QUESTIONS = [
  "When is the compost bin turned?",
  "What nozzle temperature does the printer use?",
  "When are the dogs fed breakfast?",
  "How often is the furnace filter changed?",
  "When were the tomatoes transplanted?",
  "How often are gutters cleaned?",
  "What does the birdhouse camera idea use?",
  "What am I currently reading?",
  "When is the compost bin turned?",
  "When are the dogs fed breakfast?",
  "How often is the furnace filter changed?",
  "What nozzle temperature does the printer use?",
];

// Key facts expected in a correct answer, for a simple quality score.
const EXPECTED = {
  "compost": /sunday/i,
  "nozzle": /205/,
  "dogs": /7:45/,
  "furnace": /three months/i,
  "tomatoes": /april 20/i,
  "gutters": /twice a year/i,
  "birdhouse": /solar/i,
  "reading": /birds of colorado/i,
};
function expectedFor(q) {
  const k = Object.keys(EXPECTED).find((k) => q.toLowerCase().includes(k));
  return k ? EXPECTED[k] : null;
}

async function ask(question, session_id) {
  const t0 = Date.now();
  const r = await fetch(`${BASE}/api/ask`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, session_id }) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || r.statusText);
  return { ...d, wall_ms: Date.now() - t0 };
}

const rows = [];
for (let i = 0; i < QUESTIONS.length; i++) {
  const q = QUESTIONS[i];
  // Alternate sessions so repeats land in a different session than the first asking.
  const session = i < 8 ? "bench-session-a" : "bench-session-b";
  const d = await ask(q, session);
  const exp = expectedFor(q);
  rows.push({
    run: i + 1,
    session,
    question: q,
    answered: d.answered,
    correct: exp ? exp.test(d.answer) : null,
    reused_memory: d.reused_memory,
    meko_context_tokens: d.tokens.context_sent_to_writer,
    baseline_context_tokens: d.tokens.baseline_stuff_everything,
    latency_ms: d.wall_ms,
    meko_calls: d.meko_calls.length,
  });
}

const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
const scored = rows.filter((r) => r.correct !== null);
const summary = {
  generated_at: new Date().toISOString(),
  runs: rows.length,
  meko_context_tokens_total: sum("meko_context_tokens"),
  baseline_context_tokens_total: sum("baseline_context_tokens"),
  meko_context_tokens_per_question: Math.round(sum("meko_context_tokens") / rows.length),
  baseline_context_tokens_per_question: Math.round(sum("baseline_context_tokens") / rows.length),
  reduction_pct: Math.round((1 - sum("meko_context_tokens") / sum("baseline_context_tokens")) * 1000) / 10,
  quality_correct: scored.filter((r) => r.correct).length,
  quality_scored: scored.length,
  repeats_answered_from_memory: rows.filter((r) => r.reused_memory).length,
  mean_latency_ms: Math.round(sum("latency_ms") / rows.length),
};

const md = [
  "# Token benchmark results",
  "",
  `Generated: ${summary.generated_at}`,
  "",
  "Tokens are estimated as characters divided by 4. \"Meko context tokens\" is the size of the retrieved slice handed to the answer writer. \"Baseline\" is every sample note, every saved memory and the session history, which is what an agent that stuffs all context would send.",
  "",
  "| Run | Session | Question | Correct | Reused memory | Meko context tokens | Baseline tokens | Latency ms |",
  "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ...rows.map((r) => `| ${r.run} | ${r.session} | ${r.question} | ${r.correct === null ? "n/a" : r.correct ? "yes" : "no"} | ${r.reused_memory ? "yes" : "no"} | ${r.meko_context_tokens} | ${r.baseline_context_tokens} | ${r.latency_ms} |`),
  "",
  "## Summary",
  "",
  `- Runs: ${summary.runs}`,
  `- Context tokens with Meko: ${summary.meko_context_tokens_total} total, ${summary.meko_context_tokens_per_question} per question`,
  `- Context tokens baseline (stuff everything): ${summary.baseline_context_tokens_total} total, ${summary.baseline_context_tokens_per_question} per question`,
  `- Reduction: ${summary.reduction_pct}%`,
  `- Answer quality: ${summary.quality_correct} of ${summary.quality_scored} answers contained the expected fact`,
  `- Repeat questions answered from shared memory: ${summary.repeats_answered_from_memory}`,
  `- Mean latency: ${summary.mean_latency_ms} ms`,
  "",
].join("\n");

await mkdir(join(here, "..", "docs"), { recursive: true });
await writeFile(join(here, "..", "docs", "benchmark-results.md"), md);
await writeFile(join(here, "..", "docs", "benchmark-results.json"), JSON.stringify({ summary, rows }, null, 2));
console.log(md);
