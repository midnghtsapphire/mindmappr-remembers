// End-to-end demo against a running app (npm start in another terminal).
// Shows: answering from notes, learning, a new session reusing shared memory,
// a "remember" request, an honest "not found", and the explanation of one decision.
const BASE = process.env.APP_URL || "http://127.0.0.1:4180";

async function ask(question, session_id) {
  const r = await fetch(`${BASE}/api/ask`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, session_id }) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || r.statusText);
  console.log(`\n[${session_id}] Q: ${question}`);
  console.log(`A: ${d.answer}`);
  for (const s of d.steps) console.log(`   - ${s.agent}: ${s.action} -> ${s.found}`);
  if (d.learned.length) console.log(`   saved to shared memory: ${d.learned.map((l) => l.text).join(" | ")}`);
  console.log(`   context tokens sent ${d.tokens.context_sent_to_writer} vs baseline ${d.tokens.baseline_stuff_everything}${d.reused_memory ? " (reused shared memory)" : ""}`);
  return d;
}

const stamp = Date.now().toString(36);
await ask("When are smoke alarm batteries tested?", `demo-a-${stamp}`);
await ask("Remember that I prefer answers with the time of day when a note gives one.", `demo-a-${stamp}`);
const repeat = await ask("When are smoke alarm batteries tested?", `demo-b-${stamp}`);
await ask("Who won the 1998 World Cup?", `demo-b-${stamp}`);

const ex = await (await fetch(`${BASE}/api/traces/${repeat.decision_id}`)).json();
console.log(`\n--- Explain decision ${repeat.decision_id} (trace read from ${ex.trace_read_from}) ---`);
console.log(ex.plain_explanation);
const audit = await (await fetch(`${BASE}/api/audit`)).json();
console.log(`\nAudit: ${audit.decisions} decisions, ${audit.decisions_that_reused_memory} reused memory, context tokens ${audit.context_tokens_sent_total} vs baseline ${audit.baseline_tokens_total} (${audit.reduction_pct}% less).`);
