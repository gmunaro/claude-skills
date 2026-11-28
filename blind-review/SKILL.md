---
name: blind-review
description: Blind diff review. A fresh reviewer gets only the diff, the acceptance criteria and the verification commands, without the author's intent, and judges with evidence. Sonnet high by default; the model goes up with the author and with the risk (list in the skill). Use before integrating or opening a PR with non-trivial code, after the winner of an A/B, after each fix of a finding, and when the user runs /blind-review.
---

# Blind review

Without an acceptance criterion, a blind reviewer only gives opinions: write the criterion first. A mechanical edit covered by an oracle does not need one (type 13 in `swarm`).

## Steps

1. **Packet.** Only three things: the diff (or the command that generates it), the numbered acceptance criteria (C1, C2...) and the verification commands. The PR description, the commit message, the implementer's report, the author's identity and this conversation stay out. A diff with a new or changed test gets one fixed criterion: **the test fails without the fix**. The reviewer proves it by mutation on a copy (undo the fixed line, run the test, expect red) or checks the two outputs the author showed.
2. **Lineup.** One `reviewer` agent, never below whoever wrote the diff:
   - **Default:** Sonnet high, which is how the `reviewer` already comes.
   - **Diff from Opus, Fable or the conductor:** `model: "opus"`, `effort: "high"`. To judge and review, Opus is enough as a peer of Fable: on Theo's PR review and code analysis benchmark, Fable 5.2 came out below Opus and Sonnet (https://youtu.be/yh5IAUow4Hc?t=593), took ~120 min to review 8 PRs (https://youtu.be/yh5IAUow4Hc?t=1263) and costs double per token.
   - **Risky diff (auth, money, data migration, removal of code or data in use, concurrency):** Opus high, whoever the author is. Deleting dead or test files does not count as risk. A risky diff also gets `/devils-advocate` against the design of the change, in parallel.
   - **Every round:** always a fresh reviewer.
3. **Requested output.** Copy the severity definitions and the test rule to the reviewer:
   - Verdict: `approve` or `block`.
   - Findings, each with severity, `file:line`, the problem in one sentence, the evidence (command output or a diff excerpt) and how to reproduce it. There are three severities:
     - **blocker:** the intended case, the one in the criteria, is wrong;
     - **high:** a real bug that callers of the code will hit, within the intent of the change;
     - **low:** everything else (another path, a rare case, a small cost, style, an extra test).
   - Ask for a new test only when it would catch a real regression, never one per constant, string or branch.
   - The criteria, each marked yes, no or not verified, with the evidence.
   - Suspicions without evidence, in a separate list.
   - Everything in up to 400 words.
4. **Judge.** Opus applies every criticism it receives, and a 30-line PR grew to more than a thousand lines that way (https://youtu.be/XtykeVoSmP8?t=1852). Only what changes the intended behavior goes back to the implementer.
   - **Check the severity.** Another path, a rare case or a small cost is low, whatever label the reviewer gave it.
   - **Blocker or high with evidence:** reproduce the command yourself and send it back to the implementer. Ask for the smallest fix: deleting or narrowing beats adding a lock, a cache, a helper or an option.
   - **Low:** does not become a fix. Decline it in one line and list it in the PR as a pending item.
   - **Suspicion:** you decide; it does not block.
   - **Disagreement:** answer the blocker or high with evidence (`file:line`, a test, output). Do not agree just to end the review. If the dispute continues after two replies, take it to a quick `/panel`.
5. **Rounds.**
   - **After every fix of a blocker or high there is a new round.** The author's "resolved" does not close the finding: the next reviewer closes it, reviewing only the changed code and the findings still open. A fix that only touches comments, text or formatting does not open a round.
   - **Size.** Note `git diff --shortstat <base>` before round 1 and after each fix. If the diff grew, every new line answers a blocker or high; the rest comes out before the next round.
   - **Limit:** 3 rounds; 5 only for a security or data-loss risk.
   - **Stop:** stop when a round brings no new blocker or high. If the last round of the limit still asked for a fix, you check it yourself: reproduce the finding's command and the test mutation, and say in the PR that this fix did not go through a reviewer.
6. **Close.**
   - **PR:** one verdict line with the number of rounds and, if there was one, the disagreement with the reviewer, stated in full. The declined lows go in a short list of pending items.
   - **Scoreboard:** one line in the `swarm` scoreboard, with the method `blind-review`, the rounds, the findings by severity and the diff before and after (`+N -M`).
