# A/B

Reference for the `swarm` skill. Write the rubric before launching: the oracle command for selection, or the definition of what counts as an item for coverage. All variants get the same packet. Only the last line of the prompt changes, `Approach:` (skeleton in [SKILL.md](SKILL.md)).

## Selection (with an oracle)

1. Launch 2 variants, 3 at most, with the same `model` and the same `effort` (types 7, 8 and 10 in the table). Each one runs with `isolation: "worktree"` and a different angle, for example "change as little as possible" against "fix it at the source".
2. Run the oracle yourself in each worktree. The agent's "passed" does not count.
3. The one that passes the oracle wins. Among those that pass, the smallest diff wins (`git diff --shortstat`). On a tie, the first one.
4. Read only the winner's diff and integrate it. Remove the worktrees.
5. None passed: move all of them up one step of the [ladder](ladder.md) together, to the same step, with the last ~30 lines of the oracle output in the prompt.

**Exploration and delivery** (type 10, and exploration with a measurable goal). The first round can be broad, on a branch that will not be merged; there, the tie-breaker in step 3 is the largest gain on the benchmark. Then a fresh agent receives the benchmark and the result of the exploration (the branch and the measured number) and extracts the smallest diff that keeps the gain. Only that diff goes to a PR. The exploration branch closes without a merge, with the tag `archive/<branch>` (CLAUDE.md, Git and PRs section).

## Coverage (lists)

1. Launch 2 Sonnet medium variants, read-only, with angles that change the search path: another source, another order, other terms (code against documentation, grep against reading, official docs against repository).
2. Merge by item key. What remains is the union of the items that carry `file:line` or a URL. Where the variants disagree on a fact, or the item weighs on the decision, check it at the source.
3. If the second variant brought more than 20% new items, launch a third with another angle and stop there.

## Close

One line in the scoreboard: method `ab-selection` or `ab-coverage`, the winning variant (or "union") and the reason.
