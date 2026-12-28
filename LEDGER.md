# Ledger

Append-only record of changes to this repository.

## 2026-12-28 - Initial build of MindMappr Remembers

- What: Created the repository and added the first working version of MindMappr Remembers, an entry for the ContextCon: Remember Everything hackathon (YugabyteDB / Meko).
- Why: The hackathon asks for agents that share memory and context through Meko. This project applies that to a notes assistant that answers from your own notes and remembers answers and preferences across sessions.
- How: Node.js with no npm dependencies. `src/meko-client.mjs` is a small MCP Streamable HTTP client that works with local Meko or Meko Cloud. `src/agents.mjs` runs notes-librarian (`context_search`), memory-keeper (`memory_search`, `memory_add`) and answer-writer, saves each turn with `conversation_add_message`, and stores each decision trace with `artifact_put`. `src/server.mjs` serves the web UI and API.
- Verified: Ran against local Meko 1.20261215.0. `npm run seed` indexed 6 sample notes. `npm run demo` showed an answer from notes, a saved preference, a new session reusing a saved answer from shared memory, an honest "not found", and an explanation read back from the Meko artifact. `npm run benchmark`: 12 runs, 67 vs 869 context tokens per question (92.3% fewer), 12 of 12 answers contained the expected fact. `npm test`: 7 of 7 passed.
- Files: src/, public/, scripts/, tests/, sample-notes/, docs/, Library/README.md, README.md, LICENSE, CHANGELOG.md, LEDGER.md, package.json, .gitignore.

## 2026-12-28 - Add submission presentation

- What: Added a 7-slide presentation (PowerPoint and PDF) covering the problem, the three agents, how Meko is used, the measured token result, the "Why this answer?" view, and how to run the project.
- Why: The ContextCon submission guide asks for a project presentation explaining the solution, approach and implementation.
- Verified: Converted to PDF and checked the slide images; fixed one slide where the screenshot covered the text.
- Files: docs/presentation/mindmappr-remembers-contextcon.pptx, docs/presentation/mindmappr-remembers-contextcon.pdf, CHANGELOG.md, LEDGER.md.
