---
name: babysit-pr
description: Follow a PR until it is green and approved. Use when the user asks to monitor, follow, watch, "babysit", look after or take a PR / pull request through to merge.
---

# Babysit PR

Goal: green CI and resolved reviews, within the PR's original scope.

**Waiting.** In T3 Code, `watch_pull_request` and end the turn: it wakes you. Outside T3, `/loop` or ScheduleWakeup every 270 s.

On each pass:
1. `gh pr view <n> --json state,mergeable,reviewDecision,statusCheckRollup` and `gh pr checks <n>`.
2. **CI failed.** Read the log (`gh run view --log-failed`), fix the cause, verify locally and push. Call it flaky only with proof (it passed on a rerun with no change), and note it. A timing test that failed with the machine loaded: rerun with no load before touching the code.
3. **Out of date or conflicting.** Rebase onto the base, resolve, verify and push with `--force-with-lease`, on the PR branch only.
4. **Review comments.** Ignore the ones from before the last push. Check each finding in the code: real, fix it; false, reply with the reason; outside the PR's goal, reply that it stays for later. Every reply says in its first line which model wrote it and on whose behalf.

Stop and report when it is green, resolved and, if the repo requires approval, approved, or when something needs a human decision. Merge only with the owner's explicit authorization, under the conditions the owner set.
