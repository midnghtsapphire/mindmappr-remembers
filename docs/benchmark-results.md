# Token benchmark results

Generated: 2026-12-28T22:47:12.516Z

Tokens are estimated as characters divided by 4. "Meko context tokens" is the size of the retrieved slice handed to the answer writer. "Baseline" is every sample note, every saved memory and the session history, which is what an agent that stuffs all context would send.

| Run | Session | Question | Correct | Reused memory | Meko context tokens | Baseline tokens | Latency ms |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | bench-session-a | When is the compost bin turned? | yes | yes | 70 | 696 | 415 |
| 2 | bench-session-a | What nozzle temperature does the printer use? | yes | yes | 87 | 730 | 274 |
| 3 | bench-session-a | When are the dogs fed breakfast? | yes | yes | 94 | 776 | 290 |
| 4 | bench-session-a | How often is the furnace filter changed? | yes | yes | 70 | 805 | 274 |
| 5 | bench-session-a | When were the tomatoes transplanted? | yes | no | 47 | 866 | 289 |
| 6 | bench-session-a | How often are gutters cleaned? | yes | no | 30 | 917 | 287 |
| 7 | bench-session-a | What does the birdhouse camera idea use? | yes | no | 55 | 1024 | 267 |
| 8 | bench-session-a | What am I currently reading? | yes | no | 30 | 1072 | 237 |
| 9 | bench-session-b | When is the compost bin turned? | yes | yes | 70 | 829 | 274 |
| 10 | bench-session-b | When are the dogs fed breakfast? | yes | yes | 94 | 875 | 252 |
| 11 | bench-session-b | How often is the furnace filter changed? | yes | yes | 70 | 904 | 285 |
| 12 | bench-session-b | What nozzle temperature does the printer use? | yes | yes | 87 | 938 | 250 |

## Summary

- Runs: 12
- Context tokens with Meko: 804 total, 67 per question
- Context tokens baseline (stuff everything): 10432 total, 869 per question
- Reduction: 92.3%
- Answer quality: 12 of 12 answers contained the expected fact
- Repeat questions answered from shared memory: 8
- Mean latency: 283 ms
