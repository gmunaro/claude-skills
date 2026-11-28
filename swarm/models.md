# Fable x Opus and Gemini 4 Neon: the sources

Reference for the `swarm` skill. The conclusions that change a decision are in [SKILL.md](SKILL.md); this file keeps the sources, for whoever recalibrates.

Theo's videos: "Nobody Is Competing With Anthropic" (https://youtu.be/yh5IAUow4Hc), "Stop Picking The Wrong Model" (https://youtu.be/XtykeVoSmP8) and "holy sh*t" (https://youtu.be/HQlk9RGx2dk). He had been using Fable 5.2 for 2 days in the second video (https://youtu.be/XtykeVoSmP8?t=1262) and Neon for 2 days in the third (https://youtu.be/HQlk9RGx2dk?t=430); the portrait of each model is his opinion, and the speed, quota and review-eval figures are his measurements.

## Where each one wins

- Opus is the working default, as Anthropic recommends (https://youtu.be/yh5IAUow4Hc?t=412), and it also conducts: Theo rewrote a whole compiler with Opus as conductor and implementer, and Fable does not unblock subagents where Opus could not (https://youtu.be/XtykeVoSmP8?t=947).
- Tie-breaker: work that is verified and improves round by round against an oracle stays with Opus; work where there is no objective way to say it got better (creativity, exploration, variety of options) goes to Fable (https://youtu.be/XtykeVoSmP8?t=2141). Hence Fable on SVG and UI, text and instructions for models.
- Asked for 5 solutions, Opus returns similar options; Fable varies more (https://youtu.be/XtykeVoSmP8?t=2312).
- Opus checks everything and rarely lets something through, but it applies every critique and lets the scope bloat if nobody holds it back (https://youtu.be/XtykeVoSmP8?t=1313, https://youtu.be/XtykeVoSmP8?t=1852).
- Fable found what Opus could not see when it checked the reproduction environment Opus had built (a 150x cut in the data, https://youtu.be/XtykeVoSmP8?t=1794), and it unblocks work where Opus goes in circles: "audit what was done and say what is actually missing" (https://youtu.be/XtykeVoSmP8?t=2335).
- In analysis, review and judgment it does not beat Opus (https://youtu.be/yh5IAUow4Hc?t=593). In Theo's review eval, it lets more small things through than Opus and Sonnet (https://youtu.be/XtykeVoSmP8?t=2386). That is why reviewer, advocate and juror stay on Opus.
- It has more capability, not more autonomy: it decides small things badly and keeps going on them (https://youtu.be/yh5IAUow4Hc?t=2007). Hence a closed packet and decisions in the panel.
- On UI, without a design skill it falls back to the generic look (https://youtu.be/yh5IAUow4Hc?t=1971).

## Cost, quota and speed

- Price measured in the telemetry: Fable costs twice Opus on input and output ($8 and $40 per million) and the same on cache reads.
- Quota: Fable can only use half of the weekly limit, which gives about $3k of Fable against $14k of Opus on the $200 plan, less than a quarter (https://youtu.be/XtykeVoSmP8?t=991).
- Speed: the same. Theo measures ~106 tokens/s on Fable 5.2 and ~112 on Opus 5.5 (https://youtu.be/XtykeVoSmP8?t=1167). Speed does not decide between the two.
- Quota measured at the proxy: every response on the subscription carries `Anthropic-Ratelimit-Unified-7d-Utilization` (general bucket, all models) and, on calls to Fable, `...-7d_oi-Utilization` (Fable-only bucket), each with its `-Reset`. On 2026-11-13, two of the three accounts had the Fable bucket at 94% and 99% and the general one at 70% and 98%; the third, at 11% and 48%. `scripts/cota.mjs` reads these values from the proxy's management API and, for an idle account, from ClickHouse (`cli.requests`).
- Our telemetry from 2026-11-10 to 13: Fable was 61% of the cost ($2,677 of $4,396), $1,197 on SVG and $1,174 as conductor. Hence the conductor on Opus (owner, 2026-11-13).

## Effort

- Opus: `medium` is the default; Theo thinks medium ends the turn early and prefers `high` to check more (https://youtu.be/XtykeVoSmP8?t=460). `low` and `max` are bad (https://youtu.be/XtykeVoSmP8?t=481). Past `high`, test the model above at a lower effort (https://youtu.be/XtykeVoSmP8?t=731).
- Fable `high` for skill, options and ladder step, always with a short scope and a ready packet.
- Fable `xhigh` for SVG, by the owner's decision (2026-11-13). In the scoreboard, the boss at xhigh cost $7 to $12 per piece against ~$6 at high (2026-11-11); the quality gain was not measured. Outside SVG, `xhigh` only with a measured gain: Fable high already costs almost the same as Opus xhigh (https://youtu.be/yh5IAUow4Hc?t=773).
- Fable `max` never on code: it scores worse than xhigh on most benchmarks (https://youtu.be/XtykeVoSmP8?t=507, https://youtu.be/yh5IAUow4Hc?t=724). If the owner asks for it, warn about this first.

## Weekly budget (measured on 2026-11-15)

Two Max 20x accounts (a third account is on the free plan and outside the proxy). Values are at API price, which is not an invoice; they serve to compare spend with quota.
- One account: ~$1.7k to $2k per week in the general bucket and ~$570 in Fable's. In the week of 2026-11-06 to 13, one account spent $1,640 to reach 98% of the general bucket, and $562 of Fable to reach 99% of the Fable bucket. This week the two accounts together spent $1,775 for 0.90 of summed usage. The other account had usage refunded mid-week (0.89 -> 0.19 on 2026-11-11) and does not serve as a measure.
- Ceiling of the two accounts: ~$3.6k per week, ~$510 per day. For Fable: ~$1.1k per week, ~$160 per day, which are already inside the general one.
- Spend from 2026-11-13 to 15: ~$810 per day (73% Opus, 25% Fable). At that pace the accounts run out ~2.5 days before the reset; hence the 0.05 headroom in `cota.mjs`.
- Where the cost is (telemetry from 2026-11-08 to 15):
  - Opus conductor in a high session: $20 per session, 17% of the total;
  - Opus medium conductor: $4.45 per session, but there are 416 sessions, averaging 3.8 h;
  - Fable as conductor: 16%, which should now go to zero;
  - `svg-artist`: $4.37 at high and $10.14 at xhigh;
  - implementer: Opus high $16.40 against Sonnet high $4.38.

## Gemini 4 Neon (via Antigravity, revised on 2026-11-20)

- Price and index: $3 per million input, $15 output, $0.15 on cache reads (https://youtu.be/HQlk9RGx2dk?t=300, https://youtu.be/HQlk9RGx2dk?t=311). Artificial Analysis Intelligence Index 61 at `xhigh` (#3 overall, above Opus 5.5 at 59.1 and Carbon at 60.0; https://youtu.be/HQlk9RGx2dk?t=259). TTFT cut by more than 50% after Carbon (https://youtu.be/HQlk9RGx2dk?t=450); cache hit rate still lower than Anthropic's (https://youtu.be/HQlk9RGx2dk?t=315).
- Where it won in the video:
  - code review: 21 valid findings, 5 plausible but minor and 0 wrong in Theo's bench, joining his `council` (https://youtu.be/HQlk9RGx2dk?t=1477, https://youtu.be/HQlk9RGx2dk?t=923);
  - performance with a benchmark (`ts-rust` + Antigravity's native `swarm`): 5.95x smaller (47.44 MB to 7.97 MB), 1.5x faster overall, 2.3x on Sentry, 20x on warm start and -48.6% on the suite in under 10 h (https://youtu.be/HQlk9RGx2dk?t=1156, https://youtu.be/HQlk9RGx2dk?t=1192);
  - coherence on long tasks, root-cause diagnosis and computer use (https://youtu.be/HQlk9RGx2dk?t=389, https://youtu.be/HQlk9RGx2dk?t=495, https://youtu.be/HQlk9RGx2dk?t=1021).
- Measured limits:
  - static analysis without running code: 10 wrong claims out of 72 on the `ts-rust` architecture (https://youtu.be/HQlk9RGx2dk?t=1409). Always require `file:line` and real command output;
  - weak at 3D (https://youtu.be/HQlk9RGx2dk?t=1520) and unproven on SVG (SVG stays on Fable 5.2 xhigh);
  - availability on the Google AI Pro subscription (measured on 2026-11-20 via `agy models` and `orchestrator_capabilities`): `gemini-4-neon`, `gemini-4-hydrogen`, `gemini-4-argon`, `gemini-pro-orchestrator-neon`, `gemini-3.8-flash`, `claude-opus-5-5`, `claude-sonnet-5-5` and `gpt-oss-120b-medium` (no GPT-6.2 Sol or Astra).
- Effort on the Pro account: `thought_level: "high"` for review and hard code; `medium` for straightforward tasks; `xhigh` only in a performance A/B with an objective benchmark (type 10).
- Criterion to move up to Ultra/20x and promote in the table: `n >= 5` in the scoreboard (reviews + type 9/10 + medium implementation) tying or beating Opus 5.5 with low noise, a stable Antigravity adapter in T3 Code and the Pro quota running out before the end of the week.
