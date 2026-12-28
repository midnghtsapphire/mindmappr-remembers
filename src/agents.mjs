// Three agents that share one Meko datapack:
//   notes-librarian  finds the passages in your notes that bear on the question
//   memory-keeper    recalls saved preferences, corrections and earlier answers, and saves new ones
//   answer-writer    writes the answer from only what the other two brought back, with citations
// Every step is recorded in a decision trace that is stored back in Meko as an artifact.

import { randomUUID } from "node:crypto";

export const AGENTS = {
  librarian: "notes-librarian",
  keeper: "memory-keeper",
  writer: "answer-writer",
};

export const estimateTokens = (text) => Math.ceil(String(text || "").length / 4);

const STOP = new Set("a an the and or of to in on for is it be as at by we you i that this with from are was what how when where who why do does did can could should would please me my your about tell".split(" "));

export function keywords(text) {
  return [...new Set(String(text || "").toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) || [])].filter((w) => !STOP.has(w) && w.length > 1);
}

function stem(w) {
  return w.replace(/(ing|ed|es|s)$/, "");
}

const SYNONYMS = [
  ["feed", "fed", "food", "serve", "served", "meal", "eat"],
  ["time", "when", "schedule"],
  ["buy", "purchase", "order"],
  ["fix", "repair", "replace", "replaced"],
  ["cost", "price"],
];
function expand(words) {
  const out = new Set(words);
  for (const w of words) for (const group of SYNONYMS) if (group.map(stem).includes(w)) group.map(stem).forEach((g) => out.add(g));
  return out;
}
function overlap(question, text) {
  const q = keywords(question).map(stem);
  if (!q.length) return 0;
  const t = expand(keywords(text).map(stem));
  return q.filter((w) => t.has(w) || [...t].some((x) => x.length > 3 && w.length > 3 && (x.startsWith(w) || w.startsWith(x)))).length / q.length;
}

function splitSentences(text) {
  return String(text || "")
    .replace(/^Document:.*$/gm, "")
    .replace(/^Section:.*$/gm, "").replace(/^#+\s*/gm, "")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/^[-*]\s+/, "").trim())
    .filter((s) => s.length > 2);
}

function docTitle(chunk) {
  const m = /Document:\s*(.+)\n(?:Section:\s*(.+))?/.exec(chunk || "");
  if (!m) return "note";
  const section = (m[2] || "").trim();
  return section && section !== m[1].trim() ? `${m[1].trim()} / ${section}` : m[1].trim();
}

function cleanChunk(text) {
  return String(text || "").replace(/^Document:.*\n(Section:.*\n)?/m, "").replace(/^Section:.*$/gm, "").replace(/^#+\s*/gm, "").trim();
}

export class MindMapprRemembers {
  constructor(meko, { datapackName = process.env.MEKO_DATAPACK || "mindmappr-remembers", llm = null } = {}) {
    this.meko = meko;
    this.datapackName = datapackName;
    this.datapackId = null;
    this.llm = llm;
    this.conversations = new Map();
    this.sessions = new Map();
    this.traces = [];
    this.noteChars = 0;
  }

  async boot() {
    const bootConv = await this.conversationFor(AGENTS.librarian);
    const list = await this.meko.call("datapack_list", { conversation_id: bootConv });
    const packs = Array.isArray(list) ? list : list.datapacks || list.results || [];
    let pack = packs.find((p) => (p.datapack_name || p.name) === this.datapackName);
    if (!pack) {
      const c = await this.conversationFor(AGENTS.librarian);
      pack = await this.meko.call("datapack_create", { name: this.datapackName, conversation_id: c });
    }
    this.datapackId = pack.datapack_id || pack.id;
    await this.measureCorpus();
    return this.datapackId;
  }

  // Baseline for the token comparison: the size of every note in the corpus folder.
  async measureCorpus(dir = process.env.NOTES_DIR || new URL("../sample-notes", import.meta.url).pathname) {
    try {
      const { readdir, readFile } = await import("node:fs/promises");
      const { join } = await import("node:path");
      let chars = 0;
      for (const f of await readdir(dir)) if (/\.(md|txt)$/i.test(f)) chars += (await readFile(join(dir, f), "utf8")).length;
      this.noteChars = Math.max(this.noteChars, chars);
    } catch {
      // no corpus folder; count only notes added while running
    }
    return this.noteChars;
  }

  async conversationFor(agent) {
    if (this.conversations.has(agent)) return this.conversations.get(agent);
    const c = await this.meko.call("conversation_create", {
      title: `MindMappr Remembers - ${agent}`,
      session_id: `mindmappr-remembers-${this.datapackName}-${agent}`,
      agent_id: agent,
      datapack_id: this.datapackId || undefined,
    });
    this.conversations.set(agent, c.id);
    return c.id;
  }

  base(agent) {
    return { agent_id: agent, datapack_id: this.datapackId || undefined };
  }

  async addNote({ filename, text }) {
    const { writeFile, mkdir } = await import("node:fs/promises");
    const { join } = await import("node:path");
    const { tmpdir } = await import("node:os");
    const dir = join(tmpdir(), "mindmappr-remembers-notes");
    await mkdir(dir, { recursive: true });
    const safe = filename.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.(md|txt)$/i, "") + ".md";
    const path = join(dir, safe);
    await writeFile(path, text, "utf8");
    const c = await this.conversationFor(AGENTS.librarian);
    const res = await this.meko.call("knowledgebase_upload_file", { path, conversation_id: c, ...this.base(AGENTS.librarian) });
    if (!res.already_uploaded) this.noteChars += text.length;
    for (let i = 0; i < 30; i++) {
      const st = await this.meko.call("knowledgebase_document_status", { document_key: res.document_key, conversation_id: c, ...this.base(AGENTS.librarian) }).catch(() => null);
      const state = st && (st.state || st.document_status);
      if (!st || /complete/i.test(state || "")) break;
      if (/fail/i.test(state || "")) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    return { filename: safe, already_uploaded: Boolean(res.already_uploaded) };
  }

  async remember({ text, kind = "fact", agent = AGENTS.keeper, trace = null }) {
    const norm = (t) => String(t || "").toLowerCase().replace(/\s+/g, " ").trim();
    const existing = (await this.listMemories().catch(() => [])).find((m) => norm(m.text) === norm(text));
    if (existing) return { id: existing.id, text: existing.text, kind, saved_by: existing.agent_id, duplicate: true };
    const c = await this.conversationFor(agent);
    const res = await this.meko.call("memory_add", { text, conversation_id: c, metadata: { kind }, ...this.base(agent) }, trace);
    const saved = (res.results || [])[0] || {};
    return { id: saved.id, text: saved.memory || text, kind, saved_by: agent };
  }

  async listMemories() {
    const c = await this.conversationFor(AGENTS.keeper);
    const res = await this.meko.call("memory_get_all", { conversation_id: c, ...this.base(AGENTS.keeper) });
    return (res.memories || []).map((m) => ({ id: m.id, text: m.data || m.memory, agent_id: m.agent_id, created_at: m.created_at }));
  }

  async promote(memoryId) {
    const c = await this.conversationFor(AGENTS.keeper);
    return this.meko.call("memory_promote", { conversation_id: c, memory_ids: [memoryId], ...this.base(AGENTS.keeper) });
  }

  session(sessionId) {
    const id = sessionId || randomUUID();
    if (!this.sessions.has(id)) this.sessions.set(id, { id, history: [], created_at: new Date().toISOString() });
    return this.sessions.get(id);
  }

  async ask({ question, sessionId }) {
    const started = Date.now();
    const session = this.session(sessionId);
    const trace = [];
    const steps = [];
    const decisionId = randomUUID();

    // Step 1: notes-librarian searches notes, memory and past conversations in one Meko call.
    const libConv = await this.conversationFor(AGENTS.librarian);
    const ctx = await this.meko.call("context_search", { query: question, conversation_id: libConv, limit: 6, ...this.base(AGENTS.librarian) }, trace);
    const results = ctx.results || {};
    const passages = (Array.isArray(results.knowledge_base) ? results.knowledge_base : [])
      .map((k) => ({ id: k.id, title: docTitle(k.chunk_text), text: k.chunk_text, score: k.rerank_score ?? null, match: k.match_type }))
      .filter((p) => p.score === null || p.score >= 0.05);
    steps.push({ agent: AGENTS.librarian, action: "context_search", found: `${passages.length} relevant note passages` });

    // Step 2: memory-keeper recalls what earlier sessions or other agents saved.
    const keepConv = await this.conversationFor(AGENTS.keeper);
    const memRes = await this.meko.call("memory_search", { query: question, conversation_id: keepConv, limit: 5, ...this.base(AGENTS.keeper) }, trace);
    const memories = (memRes.results || [])
      .map((m) => ({ id: m.id, text: m.memory, score: m.score ?? 0, saved_by: m.agent_id }))
      .filter((m) => (m.score >= 0.3 && overlap(question, m.text) >= 0.2) || overlap(question, m.text) >= 0.34 || (/^Q:/i.test(m.text) && overlap(question, m.text.split(/\sA:/)[0]) >= 0.6));
    steps.push({ agent: AGENTS.keeper, action: "memory_search", found: `${memories.length} relevant memories` });

    // Step 3: answer-writer writes from only the retrieved slice.
    const history = session.history;
    const contextBlock = [
      ...memories.map((m, i) => `[M${i + 1}] (memory saved by ${m.saved_by || "an earlier session"}) ${m.text}`),
      ...passages.map((p, i) => `[N${i + 1}] (${p.title}) ${cleanChunk(p.text)}`),
    ].join("\n");
    const rememberMatch = /^\s*(?:please\s+)?remember(?:\s+that)?[:,]?\s+(.+)/i.exec(question);
    const written = rememberMatch
      ? { answer: `Remembered: ${rememberMatch[1].trim()}`, citations: [], answered: true, engine: "memory_add", reasoning: "The user asked for this to be remembered, so memory-keeper saved it to shared memory." }
      : await this.writeAnswer({ question, memories, passages, contextBlock });
    steps.push({ agent: AGENTS.writer, action: written.engine, found: written.citations.length ? `cited ${written.citations.join(", ")}` : "no source cited" });

    // Step 4: learn. "Remember that ..." is saved as a memory; an answered question is saved as an outcome.
    const learned = [];
    if (rememberMatch) {
      learned.push(await this.remember({ text: rememberMatch[1].trim(), kind: "user-request", agent: AGENTS.keeper, trace }));
    } else if (written.citations.length && written.answered && !written.reused) {
      const dup = memories.some((m) => /^Q:/i.test(m.text) && overlap(question, m.text.split(/\sA:/)[0]) >= 0.75);
      if (!dup) {
        const outcome = `Q: ${question.trim()} A: ${written.answer.replace(/\s*\[(?:N|M)\d+\]/g, "").trim()}`;
        learned.push(await this.remember({ text: outcome, kind: "answered-question", agent: AGENTS.writer, trace }));
      }
    }

    // Step 5: save the turn to Meko conversation history.
    const writerConv = await this.conversationFor(AGENTS.writer);
    await this.meko
      .call("conversation_add_message", {
        conversation_id: writerConv,
        input: question,
        output: written.answer,
        plan: steps.map((s) => `${s.agent}: ${s.action} -> ${s.found}`),
        reasoning: written.reasoning,
        metadata: { decision_id: decisionId, session_id: session.id },
        ...this.base(AGENTS.writer),
      }, trace)
      .catch((e) => trace.push({ tool: "conversation_add_message", ok: false, summary: e.message.slice(0, 120) }));

    session.history.push({ question, answer: written.answer });

    const historyText = history.map((h) => `${h.question}\n${h.answer}`).join("\n");
    const baselineContextTokens = Math.ceil(this.noteChars / 4) + estimateTokens(historyText) + (await this.memoryTokens());
    const sentContextTokens = estimateTokens(contextBlock);

    const traceDoc = {
      decision_id: decisionId,
      at: new Date().toISOString(),
      session_id: session.id,
      question,
      answer: written.answer,
      answered: written.answered,
      reused_memory: Boolean(written.reused),
      engine: written.engine,
      citations: written.citations,
      reasoning: written.reasoning,
      steps,
      retrieved: {
        notes: passages.map((p, i) => ({ ref: `N${i + 1}`, title: p.title, score: p.score, excerpt: cleanChunk(p.text).slice(0, 400) })),
        memories: memories.map((m, i) => ({ ref: `M${i + 1}`, text: m.text, score: m.score, saved_by: m.saved_by })),
      },
      learned: learned.map((l) => ({ id: l.id, text: l.text, kind: l.kind, saved_by: l.saved_by })),
      meko_calls: trace,
      tokens: {
        context_sent_to_writer: sentContextTokens,
        baseline_stuff_everything: baselineContextTokens,
        meko_reported: ctx.token_savings || null,
      },
      latency_ms: Date.now() - started,
    };

    // Step 6: store the decision trace as a Meko artifact so any agent can explain it later.
    let artifact = null;
    try {
      artifact = await this.meko.call("artifact_put", {
        filename: `trace-${decisionId}.json`,
        content_base64: Buffer.from(JSON.stringify(traceDoc, null, 2)).toString("base64"),
        content_type: "application/json",
        conversation_id: writerConv,
        ...this.base(AGENTS.writer),
      }, trace);
      traceDoc.artifact = { content_hash: artifact.content_hash, filename: artifact.filename };
    } catch (e) {
      traceDoc.artifact_error = e.message.slice(0, 200);
    }
    this.traces.unshift({ decision_id: decisionId, at: traceDoc.at, question, content_hash: artifact ? artifact.content_hash : null, doc: traceDoc });
    if (this.traces.length > 500) this.traces.pop();

    return { session_id: session.id, ...traceDoc };
  }

  async memoryTokens() {
    try {
      const mems = await this.listMemories();
      return estimateTokens(mems.map((m) => m.text).join("\n"));
    } catch {
      return 0;
    }
  }

  async writeAnswer({ question, memories, passages, contextBlock }) {
    if (this.llm) {
      try {
        const system = "You answer questions from the user's own notes and saved memories. Use only the context given. Cite sources with their tags like [N1] or [M2]. If the context does not answer the question, say you could not find it in the notes. Saved memories override older notes when they conflict.";
        const prompt = `Context:\n${contextBlock || "(nothing retrieved)"}\n\nQuestion: ${question}`;
        const out = await this.llm({ system, prompt });
        const citations = [...new Set(out.text.match(/\[(?:N|M)\d+\]/g) || [])];
        return { answer: out.text.trim(), citations, answered: !/could not find/i.test(out.text), engine: `llm:${out.model || "model"}`, reasoning: "Model answered from the retrieved Meko context only." };
      } catch {
        // fall back to the extractive writer
      }
    }
    return extractiveAnswer({ question, memories, passages });
  }

  async explain(decisionId) {
    const t = this.traces.find((x) => x.decision_id === decisionId);
    if (!t) return null;
    let doc = t.doc;
    let source = "app";
    if (t.content_hash) {
      try {
        const writerConv = await this.conversationFor(AGENTS.writer);
        const got = await this.meko.call("artifact_get", { content_hash: t.content_hash, conversation_id: writerConv, ...this.base(AGENTS.writer) });
        const b64 = got.content_base64;
        if (b64) {
          doc = { ...JSON.parse(Buffer.from(b64, "base64").toString("utf8")), artifact: doc.artifact };
          source = "meko-artifact";
        }
      } catch {
        // use the in-process copy
      }
    }
    return { ...doc, trace_read_from: source, plain_explanation: plainExplanation(doc) };
  }

  listTraces() {
    return this.traces.map(({ doc, ...rest }) => ({ ...rest, answered: doc.answered, reused_memory: doc.reused_memory, tokens: doc.tokens, latency_ms: doc.latency_ms }));
  }

  auditReport() {
    const rows = this.traces.map((t) => t.doc);
    const sent = rows.reduce((a, r) => a + r.tokens.context_sent_to_writer, 0);
    const base = rows.reduce((a, r) => a + r.tokens.baseline_stuff_everything, 0);
    return {
      generated_at: new Date().toISOString(),
      decisions: rows.length,
      answered: rows.filter((r) => r.answered).length,
      decisions_that_reused_memory: rows.filter((r) => r.retrieved.memories.length > 0).length,
      context_tokens_sent_total: sent,
      baseline_tokens_total: base,
      reduction_pct: base ? Math.round((1 - sent / base) * 1000) / 10 : null,
      rows: rows.map((r) => ({
        decision_id: r.decision_id,
        at: r.at,
        question: r.question,
        answered: r.answered,
        sources: r.citations,
        memories_reused: r.retrieved.memories.length,
        learned: r.learned.length,
        context_tokens: r.tokens.context_sent_to_writer,
        baseline_tokens: r.tokens.baseline_stuff_everything,
        meko_calls: r.meko_calls.map((c) => c.tool),
        artifact: r.artifact ? r.artifact.content_hash : null,
      })),
    };
  }
}

export function extractiveAnswer({ question, memories, passages }) {
  const prior = memories.find((m) => /^Q:/i.test(m.text) && overlap(question, m.text.split(/\sA:/)[0]) >= 0.75);
  if (prior) {
    const idx = memories.indexOf(prior);
    const ans = prior.text.replace(/^Q:.*?\sA:\s*/is, "");
    return { answer: `${ans} [M${idx + 1}]`, citations: [`M${idx + 1}`], answered: true, reused: true, engine: "extractive", reasoning: "Reused an answer saved in shared memory by an earlier session or another agent." };
  }
  const candidates = [];
  memories.forEach((m, i) => {
    if (/^Q:/i.test(m.text)) return;
    for (const s of splitSentences(m.text)) candidates.push({ ref: `M${i + 1}`, sentence: s, score: overlap(question, s) + 0.15 });
  });
  passages.forEach((p, i) => {
    for (const s of splitSentences(p.text)) candidates.push({ ref: `N${i + 1}`, sentence: s, score: Math.max(overlap(question, s), 0.8 * overlap(question, `${p.title} ${s}`)) });
  });
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates.filter((c) => c.score >= 0.34).slice(0, 3);
  if (!best.length) {
    return { answer: "I could not find that in your notes or saved memories.", citations: [], answered: false, engine: "extractive", reasoning: "No retrieved passage or memory matched enough of the question." };
  }
  const seen = new Set();
  const picked = best.filter((c) => (seen.has(c.sentence) ? false : seen.add(c.sentence)));
  return {
    answer: picked.map((c) => `${c.sentence} [${c.ref}]`).join(" "),
    citations: [...new Set(picked.map((c) => c.ref))],
    answered: true,
    engine: "extractive",
    reasoning: `Picked the ${picked.length} sentence(s) from the retrieved context that share the most words with the question.`,
  };
}

export function plainExplanation(doc) {
  const lines = [];
  lines.push(`Question: ${doc.question}`);
  lines.push(`Answer: ${doc.answer}`);
  lines.push("");
  lines.push("How the agents got there:");
  for (const s of doc.steps) lines.push(`- ${s.agent} ran ${s.action} and ${s.found}.`);
  if (doc.retrieved.memories.length) {
    lines.push("");
    lines.push("Memories used:");
    for (const m of doc.retrieved.memories) lines.push(`- [${m.ref}] ${m.text} (saved by ${m.saved_by || "unknown"}, score ${Number(m.score).toFixed(2)})`);
  }
  if (doc.retrieved.notes.length) {
    lines.push("");
    lines.push("Note passages retrieved:");
    for (const n of doc.retrieved.notes) lines.push(`- [${n.ref}] ${n.title}${n.score !== null ? ` (relevance ${Number(n.score).toFixed(2)})` : ""}`);
  }
  lines.push("");
  lines.push(`Why this answer: ${doc.reasoning}`);
  if (doc.learned.length) {
    lines.push("");
    lines.push("Saved for next time:");
    for (const l of doc.learned) lines.push(`- ${l.text} (by ${l.saved_by})`);
  }
  lines.push("");
  lines.push(`Context sent to the writer: about ${doc.tokens.context_sent_to_writer} tokens. Stuffing every note, memory and earlier turn would have sent about ${doc.tokens.baseline_stuff_everything}.`);
  lines.push(`Meko calls: ${doc.meko_calls.map((c) => c.tool).join(", ")}.`);
  return lines.join("\n");
}
