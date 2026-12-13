# How often is the reader wrong?

**141 of 150 readings were right (94%). For work authorization, the reading that matters most, 58 of 60.**

`node pipeline/sample.ts` draws 150 readings at random, capped at three per company so one employer's template can't dominate, and prints each with the heading it sits under. [audit-sample.tsv](audit-sample.tsv) is the sample that was scored.

An earlier sample scored 144 of 150 and was used to fix rules, so it doesn't count. The number above comes from a fresh draw after those fixes. The scoring was done with an AI assistant reading each line against its heading; the sample is here so anyone can redo it.

| Company | Read as | Why it's wrong |
| --- | --- | --- |
| Cloudflare | won't sponsor | It's about export licences, not visas |
| Parsons | needs a clearance | Picked up a heading, not a requirement |
| Shield AI | needs a bachelor's | Two years of a degree are enough |
| Integra FEC | needs a bachelor's | All education levels are welcome |
| Procter & Gamble | needs a bachelor's | Degree due in 2028, so it's for students |
| Amazon | needs a bachelor's | For students in their last year |
| OP Labs | 3 office days | Engineering is flexible; only commercial teams are 3 days |
| Base Power | 2+ years | The years are preferred, not required |
| hyperexponential | 8+ years | The years are "ideally" |

Most of these have since been fixed and added to the tests. The score was not re-run on this sample, because it would only flatter the result.

## An independent check

Speedrun's board carries its own experience label on most roles, made without any of this code. Where both that label and the reader found a number, they agree 98% of the time. The exact count is recalculated on every build in `lib/summary.json`.
