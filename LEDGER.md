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

## 2026-12-30 - Add hosted demo, narrated video and final submission text

- What: Added a static interactive demo at `docs/index.html`, recorded interactions in `docs/demo/recorded.json`, a narrated captioned video, captions, transcript, poster and final submission text. Added links to the README and sources to Library/README.md.
- Why: ContextCon requires a recorded demo under 5 minutes and accepts a demo link. The existing video was silent. Official page rechecked 2026-12-30: https://www.hackerearth.com/lp/challenges/contextcon.
- How: Captured 10 questions in a first and a second session, plus one preference request, using a separate local Meko datapack with the fictional sample notes. The hosted page clearly states that it replays recordings. Generated free local narration with Piper. Captions are white text on a separate solid black band below the original video, preserving all original screen content.
- Hosting: GitHub Pages, publishing the `docs/` folder of `main`, at https://midnghtsapphire.github.io/mindmappr-remembers/. No paid service or Git LFS.
- Verified: `npm test`: 7 of 7 passed. Video: 222 seconds, 1920x1080, H.264 video and AAC audio. Checked rendered caption frames.
- Files: docs/index.html, docs/.nojekyll, docs/demo/, docs/SUBMISSION.md, README.md, Library/README.md, CHANGELOG.md, LEDGER.md.

## 2026-12-30 - Add demo video narrated by Audrey Evans

- Time: 2026-12-30 22:39 MT.
- What: Added `docs/demo/mindmappr-remembers-demo-audrey-voice.mp4` and `docs/demo/mindmappr-remembers-demo-audrey-voice.srt`.
- Why: Audrey Evans requested narration using her own voice on HeyGen.
- How: Generated narration from the existing demo narration with Audrey Evans's HeyGen voice clone and combined it with the video using FFmpeg. Preserved the original video timing and reburned the same captions in the existing caption band, timed to the new narration. The original `docs/demo/mindmappr-remembers-demo.mp4` remains unchanged.
- Verified: 222.00 seconds, under the contest limit of 5 minutes. Full video decoded successfully; checked audio and video streams and compared frames. No additional purchase or Git LFS was used.
- Files: docs/demo/mindmappr-remembers-demo-audrey-voice.mp4, docs/demo/mindmappr-remembers-demo-audrey-voice.srt, CHANGELOG.md, LEDGER.md.

## 2026-12-30 23:16 MT - Shortened narration and smooth transitions

- What: Added docs/demo/mindmappr-remembers-demo-audrey-voice-v2.mp4, docs/demo/mindmappr-remembers-demo-audrey-voice-v2.srt, docs/demo/mindmappr-remembers-demo-audrey-voice-v2.script.md.
- Why: Audrey Evans reported that words were cut off and transitions were abrupt, and requested shorter, simpler narration.
- How: Shortened each narration section and generated a separate HeyGen clip for each section in Audrey Evans's voice. Checked each clip with speech recognition before editing. Included every complete clip, added silence after each section, and used 0.6-second video and audio crossfades only during silence. Held the final card for 3 seconds after the last word and faded out the audio and video.
- Verified: Duration 88.47 seconds. Full decode succeeded. Checked frames and audio at every transition and during the final 10 seconds.
- Files: docs/demo/mindmappr-remembers-demo-audrey-voice-v2.mp4, docs/demo/mindmappr-remembers-demo-audrey-voice-v2.srt, docs/demo/mindmappr-remembers-demo-audrey-voice-v2.script.md, CHANGELOG.md, LEDGER.md.

## 2026-12-31 08:56 MT - Demo video v3 with presenter

- What: Added docs/demo/mindmappr-remembers-demo-audrey-voice-v3.mp4 (89.30 seconds, 1920x1080). A copy is also saved next to the previous contest cut as contextcon-demo-final-audrey-voice-v3.mp4.
- Why: Audrey Evans asked for the contest videos to have more bang and to put her on camera, using her HeyGen avatar.
- How: Used one HeyGen avatar video of her digital twin, lip-synced to the previous version's narration audio, with an energetic gesture setting. Placed her full-frame beside a large title for the intro and the ending, and in a rounded picture-in-picture frame during the demo. Scaled the demo picture to the left so the picture-in-picture frame sits in a side margin and does not cover slide text. Added a music bed with impact hits at the silent section changes, and kept the previous narration, timing and crossfades unchanged. Extended the ending so it holds for 3 seconds after the last word before the fade.
- Verified: Full decode succeeded. The audio waveform matches the previous version (correlation about 0.985). Speech recognition by section recovered the script lines, including the closing "Try MindMappr Remembers with your own notes." The last word ends near 85.5 seconds, the hold lasts about 3 seconds, and the fade follows. Checked intro, demo and ending frames.
- Files: docs/demo/mindmappr-remembers-demo-audrey-voice-v3.mp4, CHANGELOG.md, LEDGER.md.

## 2026-12-31 17:29 MT - ContextCon demo video v4

- What: Added docs/demo/mindmappr-remembers-demo-audrey-voice-v4.mp4 (89.30 seconds, 1920x1080).
- Why: Audrey Evans chose her original HeyGen look "Audrey with pastel hair podcasting" as the presenter.
- How: Generated one HeyGen video of that original photo look, lip-synced to the v3 narration audio in her voice clone. Rebuilt the v3 layout with that presenter and kept the v3 audio track unchanged.
- Verified: Full decode succeeded. The audio stream is identical to the v3 audio stream. Speech recognition matched the v3 narration, ending near 85.4 seconds. The closing card, including "Thanks for watching", stays visible until about 88.5 seconds, then fades.
- Files: docs/demo/mindmappr-remembers-demo-audrey-voice-v4.mp4, CHANGELOG.md, LEDGER.md.

## 2026-12-31 20:40 MT - ContextCon demo v5

- What: Added docs/demo/mindmappr-remembers-demo-audrey-voice-v5.mp4 (72.26 seconds, 1920x1080).
- Why: Audrey Evans approved the HeyGen look "Audrey podcasting - slim, healthy teeth" for the contest videos.
- How: Generated one HeyGen video of that look on Avatar 6 Pro, lip-synced to the existing narration audio in her voice clone. Rebuilt the v4 layout with that presenter, then shortened each section join, with 40 ms audio crossfades and short dissolves. Captions and visuals were cut on the same timeline.
- Verified: Full decode succeeded. Speech recognition matched the script through "Try MindMappr Remembers with your own notes." The ending card, including "Thanks for watching", stays visible for more than 3 seconds before the fade.
- Files: docs/demo/mindmappr-remembers-demo-audrey-voice-v5.mp4, CHANGELOG.md, LEDGER.md.
