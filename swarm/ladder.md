# Ladder with an oracle

Reference for the `swarm` skill. Each step exists only because the one below it failed the oracle. The escalation order and the effort ceilings are in [SKILL.md](SKILL.md); this file has the steps and what goes into each relaunch.

## Steps

| Step | Model and effort |
|---|---|
| 1 | Haiku medium |
| 2 | Haiku high |
| 3 | Sonnet high |
| 4 | Opus high, with a short scope and the packet ready |
| 5 | Fable high, with a short scope and the packet ready |
| 6 | The conductor does it directly |

The starting step comes from the router table: medium implementation starts at 3, hard at 4.

## Procedure

1. Write the oracle, the input packet and the files the agent may edit.
2. Launch at the starting step.
3. Run the oracle yourself. If it passed, you are done.
4. If only evidence is missing, the ladder does not go up (`SendMessage` to the same agent). If it got it wrong or got stuck, follow the escalation order in SKILL.md: fixing the prompt stays at the same step; raising the effort goes from step 1 to 2; moving up a model goes from 3 to 4 and then to 5.

   On each relaunch, the new agent gets the same packet plus the last ~30 lines of the failed output, not the diff or the reasoning of the one that failed.
5. At the end, one line in the scoreboard: method `ladder`, the step where it passed and the reason for each move up. That history sets the starting step for the next tasks of the same type.

With A/B, use a shared step: all variants run at the same step, the first one that passes ends it, and if none passes they all move up together.
