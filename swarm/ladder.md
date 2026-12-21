# Ladder with an oracle

Reference for the `swarm` skill. Each step exists only because the one below it failed the oracle. The escalation order and the effort ceilings are in [SKILL.md](SKILL.md); this file has the steps and what goes into each relaunch.

## Steps

| Step | Model and effort |
|---|---|
| 1 | Sonnet medium |
| 2 | Sonnet high |
| 3 | Opus high, with a short scope and the packet ready |
| 4 | Opus xhigh, a fresh agent, with the same packet |
| 5 | The conductor does it directly |

The starting step comes from the router table: simple implementation starts at 1, medium at 2, hard at 3. A mechanical edit (Sonnet low) that fails enters at 1.

## Procedure

1. Write the oracle, the input packet and the files the agent may edit.
2. Launch at the starting step.
3. Run the oracle yourself. If it passed, you are done.
4. If only evidence is missing, the ladder does not go up (`SendMessage` to the same agent). If it got it wrong or got stuck, follow the escalation order in SKILL.md: fixing the prompt or splitting the subtask stays at the same step; after that, one step at a time.

   On each relaunch, the new agent gets the same packet plus the last ~30 lines of the failed output, not the diff or the reasoning of the one that failed.
5. At the end, one line in the scoreboard: method `ladder`, the step where it passed and the reason for each move up. That history sets the starting step for the next tasks of the same type.
6. A failure with a repro becomes a case: save the prompt, the packet, the oracle command and the scoreboard line (it carries the type) in `~/.claude/skills/swarm/cases/<YYYY-MM-DD>-<slug>/`. A change of model, effort or prompt for a type runs against that type's cases before it goes in; this is the cheap replay of type 18 (Theo's account, https://youtu.be/DkNUoPbqdQ4?t=448).

With A/B, use a shared step: all variants run at the same step, the first one that passes ends it, and if none passes they all move up together.
