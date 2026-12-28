import test from "node:test";
import assert from "node:assert/strict";
import { extractiveAnswer, estimateTokens, keywords, plainExplanation } from "../src/agents.mjs";
import { MekoClient } from "../src/meko-client.mjs";

test("extractive writer answers from a retrieved note and cites it", () => {
  const out = extractiveAnswer({
    question: "When is the compost bin turned?",
    memories: [],
    passages: [{ title: "garden-log / Compost", text: "Document: garden-log\nSection: Compost\n\nThe compost bin is turned every Sunday evening.\nKitchen scraps go into the compost." }],
  });
  assert.equal(out.answered, true);
  assert.match(out.answer, /Sunday evening/);
  assert.deepEqual(out.citations, ["N1"]);
});

test("extractive writer reuses an answer saved in shared memory", () => {
  const out = extractiveAnswer({
    question: "When is the compost bin turned?",
    memories: [{ text: "Q: When is the compost bin turned? A: The compost bin is turned every Sunday evening.", score: 0.9, saved_by: "answer-writer" }],
    passages: [],
  });
  assert.equal(out.reused, true);
  assert.match(out.answer, /Sunday evening/);
  assert.deepEqual(out.citations, ["M1"]);
});

test("extractive writer says so when nothing matches", () => {
  const out = extractiveAnswer({ question: "What is the capital of France?", memories: [], passages: [{ title: "garden-log", text: "The compost bin is turned every Sunday evening." }] });
  assert.equal(out.answered, false);
  assert.match(out.answer, /could not find/i);
});

test("synonyms let 'fed' match 'served'", () => {
  const out = extractiveAnswer({ question: "When are the dogs fed breakfast?", memories: [], passages: [{ title: "dog-care / Dog care > Food", text: "Breakfast is served at 7:45 am and dinner at 5:30 pm." }] });
  assert.equal(out.answered, true);
  assert.match(out.answer, /7:45/);
});

test("token estimate and keywords", () => {
  assert.equal(estimateTokens("abcd"), 1);
  assert.equal(estimateTokens("abcde"), 2);
  assert.deepEqual(keywords("When is the compost bin turned?"), ["compost", "bin", "turned"]);
});

test("plain explanation names the agents and the sources", () => {
  const text = plainExplanation({
    question: "q", answer: "a", reasoning: "r",
    steps: [{ agent: "notes-librarian", action: "context_search", found: "1 relevant note passages" }],
    retrieved: { memories: [], notes: [{ ref: "N1", title: "garden-log", score: 0.9 }] },
    learned: [], meko_calls: [{ tool: "context_search" }],
    tokens: { context_sent_to_writer: 10, baseline_stuff_everything: 100 },
  });
  assert.match(text, /notes-librarian/);
  assert.match(text, /garden-log/);
});

test("MCP client defaults to local Meko", () => {
  const c = new MekoClient({ token: "x" });
  assert.match(c.url, /\/mcp$/);
});
