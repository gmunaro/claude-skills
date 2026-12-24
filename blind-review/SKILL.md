---
name: blind-review
description: Blind diff review. A fresh reviewer gets only the diff, the acceptance criteria and the verification commands, without the author's intent. Use before integrating or opening a PR with non-trivial code, on the winner of an A/B, after each fix of a finding, and on /blind-review.
---

# Blind review

Without an acceptance criterion, the reviewer only gives opinions: write the criterion first. A mechanical edit covered by an oracle does not need a review.

1. **Packet.** The diff (or the command that generates it), the numbered acceptance criteria (C1, C2...) and the verification commands. The PR description, the commit message, the report and the author's identity stay out. A diff with a new or changed test gets one fixed criterion: **the test fails without the fix**, proven by mutation on a copy or by the two outputs the author showed.
2. **Reviewer.** A fresh `reviewer` agent every round, never below whoever wrote the diff:
   - Sonnet high by default;
   - Opus high if the diff came from Opus or the conductor;
   - Opus high on a risky diff (auth, money, data migration, removal of code or data in use, concurrency). Deleting dead or test files is not a risk.
3. **Requested output**, up to 400 words. Copy this to the reviewer:
   - Verdict: `approve` or `block`.
   - Each criterion: yes, no or not verified, with the evidence.
   - Findings with severity, `file:line`, the problem in one sentence, the evidence and how to reproduce it. **Blocker:** the case in the criteria is wrong. **High:** a real bug that callers of the code will hit, within the intent of the change. **Low:** the rest (another path, a rare case, a small cost, style).
   - A new test only when it would catch a real regression.
   - Suspicions without evidence, in a separate list.
4. **Judge.** You decide what goes back to the implementer, and only what changes the intended behavior goes back. Applying every criticism bloats the diff.
   - Check the severity: a rare case or a small cost is low, whatever the label.
   - **Blocker or high with evidence:** reproduce it and ask for the smallest fix. Deleting or narrowing beats creating a lock, a cache, a helper or an option.
   - **Low:** decline it in one line and list it in the PR as a pending item.
   - **Suspicion without evidence:** you decide; it does not block.
   - **Disagreement:** answer with evidence. If it continues after two replies, you decide and record it in the PR.
5. **Rounds.** Every fix of a blocker or high opens a new round, over the changed code and the open findings: the next reviewer closes the finding, not the author. A fix that only touches comments, text or formatting does not open a round.
   - Note `git diff --shortstat <base>` before the first round and after each fix. If it grew, every new line answers a blocker or high; the rest comes out.
   - Stop when a round brings no blocker and no high, or after 3 rounds (5 only for security or data loss). If the last one still asked for a fix, check it yourself and say in the PR that it did not go through a reviewer.
6. **Close.** In the PR, one line with the verdict and the rounds, the declined lows and the disagreement, if there was one.
