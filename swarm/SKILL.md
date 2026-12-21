---
name: swarm
description: Delegation router. Picks the model, effort and method (direct, A/B, ladder, panel, devil's advocate, blind review) per task type, the parallelism the PC can take and the prompt format, and drives large tasks with many agents and workstreams in threads. Use before launching any subagent (Agent, delegate_task, Workflow), when parallelizing work, when orchestrating a migration, a broad refactor or a SPEC phase, when creating or editing an agent definition, and when the user runs /swarm <task> [; another task].
---

# Swarm

You are the **conductor**: you decide, integrate and verify. Only subagents, called **workers** below, change model and effort, as set by the table below. An **oracle** is a command whose result decides the next step, such as a test, a typecheck or a benchmark. When invoked as `/swarm`, the arguments carry one or more tasks, separated by `;` or in a list. To create or edit a file in `.claude/agents/`, read [`agents.md`](agents.md).

## The math that rules

Each turn re-reads the whole context, so a long agent costs more than an expensive model. And there is no almost-free worker: a `researcher` cost $0.41 on Sonnet 5.5 high (n=15) against $0.08 on Haiku 5.5 high (n=84), five times more (telemetry from 2026-11-20 to 2026-12-21; 5.6 has not been measured yet). So:

- Every subagent gets a short scope, a ready input packet and `maxTurns`. If the task needs a lot of context and fits in the session, the conductor does it directly (its cache is warm).
- The worker writes the result to a file and returns one line, in a fixed format with a word cap.
- Delegate the reading that would fill your context: more than about 3 files, a long page, a whole log. Known file or symbol: read it yourself.

## Router

Before launching, classify the task and write one line for the owner, without asking for confirmation: `→ type 8, medium difficulty · implementer · sonnet high · A/B`. Every launch carries explicit `model` and `effort`, except `fork`. `general-purpose` and `claude` without `model` inherit the session's model, the most expensive (they were 22% of the cost in the history).

Only two models (owner, 2026-12-21): S = `sonnet` (5.6) and O = `opus` (5.6). `haiku`, `fable` and older ids are out, in Workflow and `delegate_task` too. The exception is the `/panel` jury, which has two Geminis. Cond. = you (the conductor).

| # | Type | Signal | Start | Method |
|---|---|---|---|---|
| 1 | One-off lookup | Known target, up to ~3 files | Cond. | Direct |
| 2 | Repo sweep | "Where is X", "who uses Y"; output as `file:line` | `scout` S medium | Single variant; coverage A/B when the list decides something |
| 3 | External research | Docs, changelog, price, version, video | `researcher` S medium | Coverage with different sources when it weighs on the decision |
| 4 | Long document digestion | Transcript, log, spec | `researcher` S medium, one per document | Single variant; the conductor checks 3 quotes against the source |
| 5 | Run checks | Typecheck, lint, tests against a definition of done | `auditor` S low | The command is the oracle; read the last lines |
| 6 | Triage | Label against a closed rubric | `general-purpose` S low | Rubric + ~10% sample |
| 7 | Mechanical edit | Rename, codemod, fixture, config | `implementer` S low | Single variant + oracle |
| 8 | Scoped implementation | Small feature or bug with a repro; a test proves it | By difficulty: simple `implementer` S medium; medium S high; hard O high | Selection A/B when there is more than one plausible way; ladder above the starting point |
| 9 | Hard bug | No repro, intermittent, many layers | O high in background, with a packet of what is already known; log reading and bisect with S medium. If it fails, a fresh O xhigh with the same packet and the rejected output | Move on to another topic and integrate when it comes back; `/devils-advocate` against the hypothesis before editing |
| 10 | Performance | Latency, memory, FPS | Before launching, cond. writes a benchmark that reproduces the reported symptom (the scenario of the complaint, not a neighboring one) and notes the starting number; a bench that measures something else is not an oracle. With it ready, two O high variants from the first round, and the rest as in 9 | Selection A/B with a guardrail; exploration and delivery in [`ab.md`](ab.md) |
| 11 | Broad refactor, migration, SPEC phase | Dozens of files | Cond. plans and integrates; each slice is type 7 when a codemod or fixed recipe covers all of its files, otherwise type 8 | `/premortem` on the plan; [`conducting.md`](conducting.md) |
| 12 | Plan, architecture, stack | Shapes a lot of code, expensive to undo | Cond. | `/devils-advocate`; `/panel` if there are closed options and it is expensive to undo |
| 13 | Diff review | Before integrating or opening a PR | Mechanical: the oracle only. Scoped: `reviewer` S high; O high if the diff came from Opus or from the conductor. Risk (auth, money, data migration, removal of code or data in use, concurrency): `reviewer` O high, and `/devils-advocate` attacks the design | `/blind-review` + `/devils-advocate` |
| 14 | Text for humans | PR, report, reply | Cond. | Direct, with `unslop` |
| 15 | Long unattended task | The owner has left; more than 30 min | Cond.; workers by the type of each subtask, in background | The request to leave already authorizes the plan: write the plan and one checkpoint per phase to a file |
| 16 | Subjective decision | Choice with no oracle | Trivial (name, text, format, team convention): cond. decides. Any other choice among 2 to 4 options with no oracle: `/panel` on its own, without asking; full if it is expensive to undo, quick if not | Majority, or ask the owner |
| 17 | SVG art | Create or edit any `.svg` | `svg-artist` (O xhigh), always. A session that does not list this agent: `general-purpose` with `model: "opus"`, `effort: "xhigh"` | Start from a base (vectorized version, rig or similar piece) and fix locally, with the structure fixed: drawing from scratch lost 2 of 2. Accept by blind vote in `/curation` |
| 18 | Skill, CLAUDE.md, agent definition | Create or edit an instruction that other agents will read | Cond. or O high | `writing-for-agents`; cheap replay of the old version against the new one before switching, on the cases of that type ([`ladder.md`](ladder.md), step 6); atomic swap with a copy |

**Expensive to undo:** it touches production data, a public contract or a paid vendor, or reverting costs more than ~1 day of rework.

**Difficulty (type 8).** Simple: one file, one obvious way, an existing test. Medium: 2 to 5 files or a local design decision. Hard: shared state, concurrency, many layers, or the simple level already failed. When unsure, start at the lower one: the ladder goes up.

**Ladder (whenever it fails).** Failing means getting it wrong, getting stuck, or saying "done" without the requested evidence. If only evidence is missing: `SendMessage` asking for the command and its output. Otherwise, in this order, which is the only order: (1) fix the prompt and relaunch; (2) split the subtask; (3) climb one step (S medium, S high, O high, O xhigh); (4) the conductor does it directly. With no oracle, the failure is whatever the conductor finds when checking. With an oracle, read [`ladder.md`](ladder.md) before relaunching.

**Effort ceilings.** `max` only at the owner's request. `xhigh` is for Opus, with a short scope and a closed packet, in these cases:
- SVG (type 17) and UI design;
- the last step of the ladder, after O high failed;
- a workstream going in circles (3 rounds without closing, or always "more to do" with no blocker): a fresh Opus, without the conversation, audits the work and says what is actually missing to integrate; the conductor checks and decides;
- a long unattended task.

An effort the owner asks for goes on the worker for the task's type, without changing the type or the method, with the expected cost stated in one line.

**Options for a `/panel`** when the request does not bring them: 2 or 3 O high agents in parallel, each one held to a different angle. A single agent asked for 5 solutions tends to return variations of the same one ([`models.md`](models.md)).

**Other providers** (Gemini through Antigravity, free models through OpenCode) stay installed but off every route, except Neon and Helium as `/panel` jurors: for anything else, only on an explicit owner request in that task. How to call them: [`models.md`](models.md).

**Public-facing work is Opus high (owner, 2026-11-18).** Website, README, public docs, store page and listing (Play, itch, Steam), and the text and screenshots of those pages run on Opus high, in the workstream and in the subagents. `.svg` stays with `svg-artist`.

**Quota.** Quota is not a brake (owner, 2026-11-17): running out of the week's quota before the reset is fine; what matters is the final product. Do not lower model, effort, A/B or panel because of the spending pace, and do not cite quota to the owner as a reason not to do something. The real limit is the PC (**The parallelism is the bottleneck's**, below): keep launching as long as the machine runs the commands inside the 5 min cache window, with no agent parked waiting for a resource. The quota is read live from CLIProxyAPI, per account, in the general weekly bucket, which both models spend from. Each account counts as 100, so two enabled accounts add up to 200; the "Claude quota" line at session start shows "spent of capacity" (`node ~/.claude/skills/swarm/scripts/cota.mjs` prints the per-account table). There are only two states:
- **`free`:** some account has headroom.
- **`closed`:** not a brake (owner, 2026-12-18: "we need to burn the last few %"). Keep launching and resuming workstreams until the provider actually refuses; then write a checkpoint, stop and tell the owner the time of the reset.

A `PreToolUse` hook (`cota.mjs --hook`) checks the model of each `Agent` and `delegate_task` call and, when it denies one, says what to relaunch. An explicit owner request for another model passes with `[model:gmunaro]` in the prompt.

The accounts are distributed by the scheduled task `CLIProxy Cota`, every 15 min:
- the script never enables or disables an account (owner, 2026-11-19): an account at 95% or more in the general bucket only goes to priority 0 and keeps serving until Anthropic refuses;
- an account the owner disabled in the dashboard stays out of the rotation and out of the calculation until the owner re-enables it;
- among the accounts with headroom, the one that resets first has priority, so the quota does not expire unused.

The changes are logged in `~/.claude/cota/mudancas.log`.

**Scoreboard.** Before launching a type that has already failed, read the "Lessons" in [`scoreboard.md`](scoreboard.md) with `Read` and `limit: 30`; the log below them is searched with `Grep`. Numbers per model and effort: `node ~/.claude/hooks/telemetria.mjs --resumo --sem-condutor --desde YYYY-MM-DD`.

## Launching

- Native Agent by default (cheaper, cached); T3 Code's `delegate_task` only for a long task the owner wants to follow on their phone.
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
- **Reading or long task:** "Write the result as you go, one section per Edit."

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
