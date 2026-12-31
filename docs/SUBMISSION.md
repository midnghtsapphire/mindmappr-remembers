# MindMappr Remembers — ContextCon: Remember Everything

**Author:** Audrey Evans  
**Theme:** Do More With Fewer Tokens (Challenge 08), with a "Show Your Work" explanation for every answer  
**Team:** Solo (1)

## Submission links

- **Demo link (recorded interactive demo):** https://midnghtsapphire.github.io/mindmappr-remembers/
- **Video URL:** https://midnghtsapphire.github.io/mindmappr-remembers/demo/mindmappr-remembers-demo.mp4
- **Repository URL:** https://github.com/midnghtsapphire/mindmappr-remembers
- **Presentation (PDF):** https://midnghtsapphire.github.io/mindmappr-remembers/presentation/mindmappr-remembers-contextcon.pdf
- **Presentation (PowerPoint):** https://midnghtsapphire.github.io/mindmappr-remembers/presentation/mindmappr-remembers-contextcon.pptx
- **Captions:** https://midnghtsapphire.github.io/mindmappr-remembers/demo/mindmappr-remembers-demo.srt

The video is 3 minutes 42 seconds, with narration and burned-in captions. The hosted demo replays answers and decision traces recorded from the application running on local Meko with fictional sample notes. The repository contains the full application and setup instructions.

## Tagline

Ask your own notes. Three agents share one Meko datapack, so what one session learns, the next one knows.

## Description

MindMappr Remembers is a notes assistant that answers questions from your own notes and remembers what it worked out. Three agents, notes-librarian, memory-keeper and answer-writer, share one Meko datapack. The librarian runs context_search across notes, memory and past conversations. The memory keeper recalls answers, preferences and corrections saved by earlier sessions. The writer answers from only that retrieved slice and cites each source. Answered questions and "Remember that ..." requests are saved back to shared memory, so a new session reuses them instead of working them out again. Every decision trace is stored as a Meko artifact, and "Why this answer?" reads it back and explains the decision in plain language.

In a 12-run benchmark on the sample notes, the context handed to the answer writer averaged 67 tokens per question with Meko, against 869 tokens for a baseline that stuffs every note, every saved memory and the session history into each prompt. That is 92.3% fewer context tokens, and 12 of 12 answers contained the expected fact. The app runs on local open-source Meko with no model API key, and the same code connects to Meko Cloud on YugabyteDB by setting the Meko URL and key.

## Problem and approach

Notes assistants forget between sessions. Working an answer out again by sending every note to the writer costs tokens, and people have no easy way to see why an answer was given.

MindMappr Remembers keeps shared memory in Meko. Answers are learned once and stored as question-and-answer memories, then reused in later sessions. Users save preferences and corrections with "Remember that ...".

## How Meko is used

| Meko feature | Use |
| --- | --- |
| Datapack | One shared workspace for notes-librarian, memory-keeper and answer-writer |
| Knowledge base | Notes are indexed once and retrieved with hybrid search |
| `context_search` | Retrieves a relevant slice of notes, memory and past conversations, with relevance scores |
| Shared memory | `memory_add`, `memory_search`, `memory_get_all` and `memory_promote` store, recall and share answers and preferences |
| Conversations | `conversation_create` and `conversation_add_message` record agent turns |
| Artifacts | `artifact_put` and `artifact_get` store and read decision traces |

## Benchmark

Measured on December 28, 2026, over 12 runs with the sample notes: 8 questions, 4 of them repeated in a new session.

| Measure | Baseline: all notes, memories and session history | With Meko |
| --- | --- | --- |
| Context tokens per question | 869 | 67 |
| Context tokens, 12 runs | 10,432 | 804 |
| Answers containing the expected fact | Not measured for the baseline | 12 of 12 |

Both conditions use the same questions and the same extractive writer. Tokens are estimated as characters divided by 4. The Meko measurement counts the retrieved slice handed to the answer writer, and the baseline counts every sample note, saved memory and session-history turn. This is a comparison of writer context, not a measurement of monetary cost or all retrieval traffic. Mean latency for the Meko runs was 283 ms.

## Auditability

Each trace records agent steps, retrieved notes with relevance scores, memories used and which agent saved them, what was learned, every Meko call with latency, token counts and the artifact hash. "Why this answer?" reads that trace back from Meko. The audit report lists all decisions.

## Built with

Meko (local open-source Meko 1.20261215.0; Meko Cloud on YugabyteDB also supported), Node.js, and MCP over Streamable HTTP.

## Setup

Requires Node.js 20 or newer and Meko. No npm dependencies.

```bash
git clone https://github.com/midnghtsapphire/mindmappr-remembers.git
cd mindmappr-remembers
meko start
npm run seed
npm start
```

Open http://127.0.0.1:4180. Run `npm test` for the seven unit tests and `npm run benchmark` to repeat the benchmark.

## Documentation

- Architecture: https://github.com/midnghtsapphire/mindmappr-remembers/blob/main/docs/ARCHITECTURE.md
- Benchmark results: https://github.com/midnghtsapphire/mindmappr-remembers/blob/main/docs/benchmark-results.md

## Credits and AI assistance

- Meko by YugabyteDB, open-source context engine, Apache License 2.0: https://github.com/yugabyte/meko
- Node.js (MIT License) and the Model Context Protocol (MIT License).
- Video narration generated with Piper using the LJ Speech voice.
- MindMappr Remembers is released under the MIT License.

**AI helped:** AI assistance was used to develop the application, prepare the demo page and documentation, and generate the video narration.
