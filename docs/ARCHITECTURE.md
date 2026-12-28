# Architecture

## Overview

```
 Browser UI (public/index.html)
        |
        v
 Node.js HTTP server (src/server.mjs, no dependencies)
        |
        v
 Three agents (src/agents.mjs)
   notes-librarian -> memory-keeper -> answer-writer
        |
        v  MCP over Streamable HTTP (src/meko-client.mjs)
 Meko datapack "mindmappr-remembers"
   knowledge base | memory | conversations | artifacts
   (Meko Cloud runs on YugabyteDB; local Meko stores data in SQLite with sqlite-vec)
```

## One question, step by step

1. `context_search` (notes-librarian): searches notes, memory and past conversations together. Note passages with a rerank score under 0.05 are dropped.
2. `memory_search` (memory-keeper): finds memories saved by any agent or session. Weak matches that share no words with the question are dropped.
3. The answer writer gets only the retrieved slice. If a saved answer to the same question is in memory, it is reused. Otherwise the sentences that share the most words with the question are picked, and each is cited `[N#]` or `[M#]`. With `LLM_BASE_URL` set, a model writes the answer from the same slice.
4. Learning: an answered question is saved with `memory_add` as `Q: ... A: ...` by answer-writer. "Remember that ..." is saved by memory-keeper. Exact duplicates are skipped.
5. `conversation_add_message` (answer-writer): stores the turn with the plan (agent steps) and reasoning.
6. `artifact_put`: stores the decision trace JSON. "Why this answer?" reads it back with `artifact_get`.

## Sessions and shared memory

A session only keeps its own question history in the app. Memory, notes, conversations and traces live in the Meko datapack, so a new session, or a restarted server, still finds what earlier sessions learned.

## Token accounting

- **Meko context tokens**: estimated tokens (characters / 4) of the retrieved slice handed to the answer writer.
- **Baseline**: estimated tokens of every sample note, every saved memory and the session history, which is what an agent that stuffs all of its context into each prompt would send.
- Meko also reports its own `token_savings` on `context_search`; it is kept in each trace as `meko_reported`.

See `benchmark-results.md` for the measured runs and `../scripts/benchmark.mjs` for the method.

## Auditability

Every decision trace records the question, answer, agent steps, retrieved notes with relevance scores, memories used and which agent saved them, what was learned, every Meko call with its latency, token counts, and the artifact hash. The audit report (`/api/audit`) tabulates all decisions.
