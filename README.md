# MindMappr Remembers

A notes assistant that answers questions from your own notes and **remembers**. Three agents share one [Meko](https://mekodata.ai) datapack, so an answer worked out in one session, or a preference saved once, is reused by the next session instead of being worked out again.

Built for **ContextCon: Remember Everything**, the YugabyteDB / Meko hackathon on HackerEarth. Theme: **Do More With Fewer Tokens** (Challenge 08), with a "Show Your Work" explanation for every answer.

MindMappr is a notes-and-assistant app. This project takes its "answer from your own notes" idea and gives it shared, persistent memory on Meko.

## Hosted demo and submission

- [Interactive demo](https://midnghtsapphire.github.io/mindmappr-remembers/): replays recorded answers and decision traces from local Meko using fictional sample notes.
- [Narrated demo video](https://midnghtsapphire.github.io/mindmappr-remembers/demo/mindmappr-remembers-demo.mp4): 3 minutes 42 seconds, with captions.
- [Submission text](docs/SUBMISSION.md)

## What it does

1. **notes-librarian** runs Meko `context_search` to pull only the note passages, memories and past turns that bear on the question.
2. **memory-keeper** runs `memory_search` to recall preferences, corrections and answers saved earlier by any session or agent.
3. **answer-writer** writes the answer from just that retrieved slice, citing each source as `[N1]` (note) or `[M1]` (memory). If an earlier session already answered the same question, it reuses that saved answer.
4. Answered questions are saved back to shared memory with `memory_add`, so the next session can reuse them. "Remember that ..." saves a preference or correction.
5. Each turn is stored in Meko conversation history (`conversation_add_message`), and the full decision trace is stored as a Meko artifact (`artifact_put`).
6. **Why this answer?** reads the trace back from Meko and explains the decision in plain language. The **audit report** lists every decision with its sources, memory reuse, Meko calls and token counts.

The answer writer is extractive by default, so the demo runs with **no model API key**. Set `LLM_BASE_URL` and `LLM_MODEL` (any OpenAI-compatible endpoint) to have a model write the answer from the same retrieved context.

## Results

From [`docs/benchmark-results.md`](docs/benchmark-results.md), 12 runs on the sample notes (8 questions, 4 of them repeated in a new session):

| Measure | Baseline: stuff every note, memory and earlier turn | With Meko retrieval and shared memory |
| --- | --- | --- |
| Context tokens per question | 869 | 67 |
| Context tokens, 12 runs | 10,432 | 804 |
| Answers containing the expected fact | n/a | 12 of 12 |

That is **92.3% fewer context tokens** with the same answers. Repeat questions were answered from shared memory. Tokens are estimated as characters divided by 4.

## Requirements

- Node.js 20 or newer. No npm dependencies.
- Meko. Either:
  - **Local Meko** (open source, Apache 2.0): `curl -fsSL https://mekodata.ai/install.sh | sh`, then `meko start`. It listens on `http://127.0.0.1:7777`. The app reads the local token with `meko token`.
  - **Meko Cloud** (free account at https://cloud.mekodata.ai, backed by YugabyteDB): set `MEKO_MCP_URL=https://mcp.mekodata.ai/mcp` and `MEKO_TOKEN=<API key from Settings > API Keys>`.

## Setup and run

```bash
# 1. Start Meko locally (or set the Meko Cloud variables above)
meko start

# 2. Load the sample notes into the Meko knowledge base
npm run seed

# 3. Start the app
npm start
# open http://127.0.0.1:4180
```

Try it:

```bash
npm run demo        # scripted walkthrough: answer, remember, new session reuses memory, explain, audit
npm run benchmark   # 12-run token comparison, writes docs/benchmark-results.md
npm test            # unit tests for the answer writer and helpers
```

Add your own notes from the web page ("Add a note") or with `node scripts/seed.mjs /path/to/notes-folder` (Markdown or text files).

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `MEKO_MCP_URL` | `http://127.0.0.1:7777/mcp` | Meko MCP endpoint (local or cloud) |
| `MEKO_TOKEN` | output of `meko token` | Local Meko token or Meko Cloud API key |
| `MEKO_DATAPACK` | `mindmappr-remembers` | Datapack the agents share |
| `PORT`, `HOST` | `4180`, `127.0.0.1` | Web server |
| `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` | unset | Optional model writer |

Never commit tokens or keys. `.env` is ignored.

## HTTP API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Meko connection and datapack |
| POST | `/api/ask` | `{ question, session_id? }` returns the answer, steps, sources, tokens and decision id |
| POST | `/api/notes` | `{ filename, text }` adds a note to the knowledge base |
| GET / POST | `/api/memory` | List or save shared memories |
| POST | `/api/memory/promote` | `{ id }` promotes a memory to shared knowledge |
| GET | `/api/traces`, `/api/traces/:id` | Decision list, and one decision explained from its Meko artifact |
| GET | `/api/audit` | Audit report over all decisions |

## How Meko is used

| Meko feature | Use in this project |
| --- | --- |
| Datapack | One shared workspace, `mindmappr-remembers`, for all three agents |
| Knowledge base | Your notes, uploaded and searched with hybrid search |
| `context_search` | One call across notes, memory and past conversations, with relevance scores |
| Memory (`memory_add`, `memory_search`, `memory_get_all`, `memory_promote`) | Saved answers, preferences and corrections shared across sessions and agents |
| Conversations | Each agent has a stored conversation; every turn is saved with its plan and reasoning |
| Artifacts | Each decision trace is stored as a JSON artifact and read back for "Why this answer?" |

More detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Screenshots

![Answer from notes](docs/screenshots/02-answer-from-notes.png)

![A new session reuses shared memory](docs/screenshots/03-new-session-reuses-memory.png)

## License

MIT. See [LICENSE](LICENSE).
