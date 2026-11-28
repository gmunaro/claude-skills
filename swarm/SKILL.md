---
name: swarm
description: Delegation router. Picks the model, effort and method (direct, A/B, ladder, panel, devil's advocate, blind review) per task type, the parallelism the PC can take and the prompt format, and drives large tasks with many agents and workstreams in threads. Use before launching any subagent (Agent, delegate_task, Workflow), when parallelizing work, when orchestrating a migration, a broad refactor or a SPEC phase, when creating or editing an agent definition, and when the user runs /swarm <task> [; another task].
---

# Swarm

You are the **conductor**: you decide, integrate and verify. Only subagents, called **workers** below, change model and effort, as set by the table below. An **oracle** is a command whose result decides the next step, such as a test, a typecheck or a benchmark. When invoked as `/swarm`, the arguments carry one or more tasks, separated by `;` or in a list. To create or edit a file in `.claude/agents/`, read [`agents.md`](agents.md).

## The math that rules

Each turn re-reads the whole context, so a long agent costs more than an expensive model (telemetry: Fable high of 64 min, $15.41; Opus high of 26 min, $3.45; Haiku, $0.02 to $0.06). So:

- Sonnet, Opus or Fable only with a short scope, a ready input packet (the conductor or a Haiku gathers the facts first) and `maxTurns`. Long, exploratory work stays with Haiku. If the expensive model needs a lot of context and the task fits in the session, the conductor does it directly (its cache is warm).
- The worker writes the result to a file and returns one line, in a fixed format with a word cap.
- More than about 3 files, a long page or a whole log: the reading goes to a Haiku. Known file or symbol: read it yourself.

## Router

Before launching, classify the task and write one line for the owner, without asking for confirmation: `→ type 8, medium difficulty · implementer · sonnet high · A/B`. Every launch carries explicit `model` and `effort`, except `fork`. `general-purpose` and `claude` without `model` inherit the session's model, the most expensive (they were 22% of the cost in the history).

H = Haiku 5.5, S = Sonnet 5.5, O = Opus 5.5, F = Fable 5.2, N = Gemini 4 Neon (via `delegate_task` on `antigravity`). Cond. = you (the conductor).

| # | Type | Signal | Start | Method |
|---|---|---|---|---|
| 1 | One-off lookup | Known target, up to ~3 files | Cond. | Direct |
| 2 | Repo sweep | "Where is X", "who uses Y"; output as `file:line` | `scout` H medium | Single variant; coverage A/B when the list decides something |
| 3 | External research | Docs, changelog, price, version, video | `researcher` H medium | Coverage with different sources when it weighs on the decision |
| 4 | Long document digestion | Transcript, log, spec | `researcher` H medium, one per document | Single variant; the conductor checks 3 quotes against the source |
| 5 | Run checks | Typecheck, lint, tests against a definition of done | `auditor` H medium | The command is the oracle; read the last lines |
| 6 | Triage | Label against a closed rubric | `general-purpose` H medium | Rubric + ~10% sample |
| 7 | Mechanical edit | Rename, codemod, fixture, config | `implementer` H medium | Single variant + oracle |
| 8 | Scoped implementation | Small feature or bug with a repro; a test proves it | By difficulty: simple `implementer` H high; medium S high; hard O high | Selection A/B when there is more than one plausible way; ladder above the starting point |
| 9 | Hard bug | No repro, intermittent, many layers | O high in background, with a packet of what is already known; log reading and bisect with H medium. If Opus fails, N high (`antigravity`) or F high with the same packet and the rejected output | Move on to another topic and integrate when it comes back; `/devils-advocate` against the hypothesis before editing |
| 10 | Performance | Latency, memory, FPS | Same as 9; the benchmark is the oracle. In an A/B with a benchmark, N high (or xhigh) joins as a variant from another model family | Selection A/B with a guardrail |
| 11 | Broad refactor, migration, SPEC phase | Dozens of files | Cond. plans and integrates; each slice is type 7 when a codemod or fixed recipe covers all of its files, otherwise type 8 | `/premortem` on the plan; [`conducting.md`](conducting.md) |
| 12 | Plan, architecture, stack | Shapes a lot of code, expensive to undo | Cond. | `/devils-advocate`; `/panel` if there are closed options and it is expensive to undo |
| 13 | Diff review | Before integrating or opening a PR | Mechanical: the oracle only. Scoped: `reviewer` S high; O high if the diff came from Opus, from Fable or from the conductor. Risk (auth, money, data migration, removal of code or data in use, concurrency): `reviewer` O high, and `/devils-advocate` attacks the design | `/blind-review` + `/devils-advocate` |
| 14 | Text for humans | PR, report, reply | Cond. | Direct, with `unslop` |
| 15 | Long unattended task | The owner has left; more than 30 min | Cond.; workers by the type of each subtask, in background | The request to leave already authorizes the plan: write the plan and one checkpoint per phase to a file |
| 16 | Subjective decision | Choice with no oracle | Trivial (name, text, format, team convention): cond. decides. Any other choice among 2 to 4 options with no oracle: `/panel` on its own, without asking; full if it is expensive to undo, quick if not | Majority, or ask the owner |
| 17 | SVG art | Create or edit any `.svg` | `svg-artist` (F xhigh), always. A session that does not list this agent: `general-purpose` with `model: "fable"`, `effort: "xhigh"` | Start from a base (vectorized version, rig or similar piece) and fix locally, with the structure fixed: drawing from scratch lost 2 of 2. Accept by blind vote in `/curation` |
| 18 | Skill, CLAUDE.md, agent definition | Create or edit an instruction that other agents will read | F high | `writing-for-agents`; cheap replay of the old version against the new one before switching; atomic swap with a copy |

**Expensive to undo:** it touches production data, a public contract or a paid vendor, or reverting costs more than ~1 day of rework.

**Difficulty (type 8).** Simple: one file, one obvious way, an existing test. Medium: 2 to 5 files or a local design decision. Hard: shared state, concurrency, many layers, or the simple level already failed. When unsure, start at the lower one: the ladder goes up.

**Ladder (whenever it fails).** Failing means getting it wrong, getting stuck, or saying "done" without the requested evidence. If only evidence is missing: `SendMessage` asking for the command and its output. Otherwise, in this order, which is the only order: (1) fix the prompt and relaunch; (2) if it is Haiku medium, move up to Haiku high; (3) split the subtask; (4) move up a model (H high, S high, O high, N high or F high); (5) the conductor does it directly. Nobody goes up to xhigh outside the exceptions below. With no oracle, the failure is whatever the conductor finds when checking. With an oracle, read [`ladder.md`](ladder.md) before relaunching.

**Effort ceilings.** `max` only at the owner's request: Haiku max spent 3 times the output of high and fell over from compaction. `xhigh` only for a long unattended task, for SVG (Fable xhigh, owner's decision of 2026-11-13) and for Neon in a performance A/B with an objective benchmark (type 10). An effort the owner asks for goes on the worker for the task's type, without changing the type or the method, with the expected cost stated in one line.

**Fable x Opus** (sources in [`models.md`](models.md)). Opus is the default and is the conductor. Tie-breaker: what can be proven with an oracle stays on Opus; what has no objective measure (visual, text, variety of ideas) goes to Fable. Fable costs twice as much per token and has less than a quarter of Opus's quota, so the conductor calls it as a subagent, with a short scope, a closed packet and `maxTurns`, in these cases, as long as the Fable quota is not closed (**Quota**, below):
- SVG (type 17, xhigh) and UI;
- skill, CLAUDE.md and agent definition (type 18, high);
- options for a `/panel` when the request does not bring them: asked for 5 solutions, Opus returns similar options;
- a hard bug after Opus failed (type 9) and step 5 of the ladder;
- a workstream going in circles (3 rounds without closing, or Opus keeps finding "more to do" with no blocker): Fable high audits the work and says what is actually missing to integrate; the conductor checks and decides.

**Neon via Antigravity (Pro account, sources in [`models.md`](models.md)).** It comes in via `delegate_task` (`providerInstanceId: "antigravity"`, `model: "gemini-4-neon"`, `options: { thought_level: "high" }`) in these cases:
- PR review in `council` and in the `sol-loop` pilot (CLAUDE.md, `tstack` section);
- a performance A/B with an objective benchmark (type 10; `thought_level: "xhigh"` only with a benchmark);
- a hard bug after Opus failed (type 9) or a workstream going in circles, as an alternative to Fable high from another model family;
- continuity when Claude's general bucket closes.

On the Pro account the quota is short: keep Haiku on types 2 to 7 and Opus as the daily conductor; SVG stays on Fable xhigh. In any use of Neon, require `file:line` or real command output for every claim (in the static-analysis bench with no execution, it got 10 of 72 claims wrong). Pruning rule: measure `n >= 5` in the scoreboard (real blockers vs. false alarms in review; a pass with an oracle on types 9 and 10) before promoting or retiring it.

**Public-facing work is Opus high (owner, 2026-11-18).** Website, README, public docs, store page and listing (Play, itch, Steam), and the text and screenshots of those pages run on Opus high, in the workstream and in the subagents, even when the work is visual or text. The exception is creating or editing an `.svg`, which stays with `svg-artist`.

Reviewer, advocate and juror stay on Opus: when judging, Fable lets more through and costs twice as much. Fable effort: `xhigh` for SVG, `high` for the rest, `max` never on code (it scores worse than xhigh; if the owner asks for it, warn about this first).

**Quota.** Quota is not a brake (owner, 2026-11-17): running out of the week's quota before the reset is fine; what matters is the final product. Do not lower model, effort, A/B or panel because of the spending pace, and do not cite quota to the owner as a reason not to do something. The real limit is the PC (**The parallelism is the bottleneck's**, below): keep launching as long as the machine runs the commands inside the 5 min cache window, with no agent parked waiting for a resource. The quota is read live from CLIProxyAPI, per account, in two weekly buckets: the general one, which every model spends from, Fable included, and Fable's own. Each account counts as 100, so two enabled accounts add up to 200; the "Claude quota" line at session start shows "spent of capacity" (`node ~/.claude/skills/swarm/scripts/cota.mjs` prints the per-account table). There are only two states:
- **`free`:** some account has headroom. The table and the Fable cases apply in full.
- **Fable `closed`:** no account has Fable. SVG goes to `general-purpose` Opus high; the rest, Opus high (or Neon high on types 9 and 10).
- **General `closed`:** Claude stops; delegate or carry on via `antigravity` (`gemini-4-neon`, `thought_level: "high"`) while there is Pro quota, and tell the owner the time of the Claude reset.

A `PreToolUse` hook denies the call to Fable only when Fable is closed, and says what to relaunch. An explicit owner request passes with `[fable:gmunaro]` in the prompt.

The accounts are distributed by the scheduled task `CLIProxy Cota`, every 15 min:
- the script never enables or disables an account (owner, 2026-11-19): an account at 95% or more in the general bucket only goes to priority 0 and keeps serving until Anthropic refuses;
- an account the owner disabled in the dashboard stays out of the rotation and out of the calculation until the owner re-enables it;
- among the accounts with headroom, the one that resets first has priority, so the quota does not expire unused;
- Fable exhausted on one account cools down only Fable on it (`model-level-cooling` in the proxy).

The changes are logged in `~/.claude/cota/mudancas.log`.

**Scoreboard.** Before launching a type that has already failed, read the "Lessons" in [`scoreboard.md`](scoreboard.md) with `Read` and `limit: 30`; the log below them is searched with `Grep`. Numbers per model and effort: `node ~/.claude/hooks/telemetria.mjs --resumo --sem-condutor --desde YYYY-MM-DD`.

## Launching

- Native Agent by default (cheaper, cached); T3 Code's `delegate_task` only for a long task the owner wants to follow on their phone or that needs another provider.
- Independent subtasks go out in the same message, in background; carry on with other work until the notification arrives, without polling for progress.
- Whoever edits in parallel goes with `isolation: "worktree"`. Each file has a single owner.
- **The parallelism is the bottleneck's.** Count what the agents will compete for:
  - **A resource with a counted slot** (Godot, GPU, emulator or device, export): queue. The agent takes its turn with a call that blocks until the resource is free (the project's lock script; in Dawnbringer, `godot_slot.sh`), runs in a batch everything that needs that ownership and releases it on exit. Without a lock script, one agent at a time on the resource. Every ownership has a registered owner and a time cap, and the process dies with the turn that launched it. A script that others are executing is replaced by atomic substitution (write beside it and `mv`): bash reads it bit by bit.
  - **A dependent track** is only launched after the previous one delivers.
  - **CPU and RAM:** readers up to 40-60; editors in worktrees start at 4, created in sequence, and go up to 16 after a batch of 2 without stalling; heavy checks start at 4-6, with `--maxWorkers=2`, and go up to 12 the same way; 100 in total. Before a large batch of editors or checks, measure (`Get-Counter '\Processor(_Total)\% Processor Time'`, `Get-CimInstance Win32_OperatingSystem | select FreePhysicalMemory`).
  - A timing test that fails on a loaded machine is load until proven otherwise: rerun it with no load before touching the code.
- A batch of dozens of identical agents: first run a wave of 2 or 3, read the tokens in the telemetry and multiply; the cost goes into the plan.
- Scope larger than one worker: slice it by area, each slice well under 100K of context.
- `reviewer` is always fresh each round, without inheriting the conversation. `fork` inherits the model and the whole context: only for a short task that depends on the current context. To continue with an agent that finished, `SendMessage`.

## Prompt

The subagent does not see the conversation. Fill in this skeleton; the line that changes between the variants of an A/B goes last:

```
Goal: <one sentence>.
Context: <only what it cannot find on its own>.
May read: <...>. May edit: <files, or "nothing">.
Done when: <command or observation>.
Reply in: <format>, up to <N> words. Every claim with file:line, a URL you read, or command output; mark everything else [unverified].
Approach: <angle of this variant>.
```

Add as the work requires:
- **Web research:** "Today is YYYY-MM-DD. Versions, prices and 'the latest' may have changed since your training: search before stating anything. If the premise of the question is false, say so."
- **Verifiable edit:** "Before saying done, run a real check that exercises the change (tests, typecheck, build or the command itself). A syntax-only check does not count. If no check can run, say which one and why. Prove each new test by mutation: undo the fix, watch the test fail, restore, and show both outputs."
- **Haiku on a long task:** "Write the result as you go, one section per Edit. What fills your context is your own reasoning."

## Large task, A/B and Workflow

- Broad refactor, migration, SPEC phase, or work split across several threads: read [`conducting.md`](conducting.md) before planning (plan with owners, integration, verification, report, workstream brief).
- A/B: write the rubric before launching and read [`ab.md`](ab.md) (coverage for lists, selection only with an oracle). Everything else, single variant: an LLM judge without verification gains little and has position bias and self-preference bias.
- Workflow: on an explicit request (`/swarm`, "ultracode", "use a workflow") and with more than ~10 independent pieces or several phases, use the `Workflow` tool, loading the `workflow-authoring` skill first, with `model` and `effort` on each `agent()` and `schema` for compact returns. Saved workflows live in `~/.claude/workflows/`.

## Verify and close

- No worker's output goes in until you have checked the diff and the last lines of the output of the done command.
- The fix for a review finding is checked again, by a fresh reviewer or, at the round cap, by you with the finding's command (`/blind-review`).
- **Scoreboard:** only the integrator writes. One line per A/B, split, escalation or method: `YYYY-MM-DD | subtask | type# | method | model effort | result (passed, failed or escalated to X) | reason`, appended by the shell (`printf '%s\n' '<line>' >> ~/.claude/skills/swarm/scoreboard.md`), without opening the file. A pattern that shows up in 2 or more lines becomes a lesson at the top; with more than 60 lines in the log, the old ones go to `scoreboard-archive.md`.
- **Promoting or demoting** the default for a type requires n ≥ 5 on the same type and a 20-point difference in pass rate, with cost per pass at most 2 times the default's. The change goes to `/panel` and becomes a lesson.
- **Pruning.** A new rule in a skill, CLAUDE.md or an agent definition says what it measures (a number or a command). A rule that shows no gain at n ≥ 5 in the scoreboard is removed.
