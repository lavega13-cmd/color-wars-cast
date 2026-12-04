# Color Wars Cast: economics

Status: not fully measured. I had no Langfuse keys on this run, so I have no per-line or per-game cost to report. I'm not making numbers up. What I can state is below, and every measured cell says so.

## 1. What one viewer costs

Where the numbers come from: no Langfuse project and no broadcast ids yet, because no keys were set.
Game I'd measure: r01-s26 (red Bot 8 vs blue Bot 10). Voice: Fenrir. Persona: Mac Daddy.

| Number | Value | Where I found it |
| --- | --- | --- |
| Lines in the broadcast | not measured | needs Langfuse |
| Cost per line (average) | not measured | needs Langfuse |
| Cost per game (one 2-minute broadcast) | not measured | needs Langfuse |
| Latency (update to first audio, average) | not measured | needs Langfuse |
| Audio seconds per game | not measured | needs Langfuse metadata |
| Cost per viewer-hour | not measured | cost per game x 30 games an hour |

What I know without measuring: every viewer opens their own live voice session, so cost grows with each viewer. Google's list price in `lib/ai/pricing.ts` is $0.30 to $0.50 per million input tokens and $2.50 to $3 per million output tokens. The live voice model charges for audio tokens, so I expect audio out to cost the most. That's a guess until Langfuse confirms it.

## 2. Two voices or two personas

Not compared yet. I picked Fenrir ("excitable") for the Mac Daddy persona. The plan was Fenrir vs Puck ("upbeat") on game r01-s26. I didn't run it, so I have no cost, latency or sound comparison to give.

## 3. My price

Model: free with ads (a sponsor read between games).

Draft price sentence for the pricing page (Luis to confirm): "Every game is free. A short word from our sponsor pays for the voice."

I can't show a gross margin, because cost to serve one viewer-hour isn't measured. Once Langfuse gives me cost per game, margin = (ad revenue per viewer-hour minus cost per viewer-hour) divided by ad revenue per viewer-hour.

## 4. One residual risk

Live voice cost scales with every viewer and I haven't measured it, so free with ads could lose money. Before launch I'd watch one full game in Langfuse, work out cost per viewer-hour, and only then set how many sponsor reads each hour needs to cover it.
