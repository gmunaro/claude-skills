# swarm + panel: a Claude Code workflow for running many agents cheaply

<p align="center"><img src="assets/hero.svg" alt="swarm picks the cheapest model that can do the job; panel lets four jurors vote when no test can" width="100%"></p>

Running many Claude Code subagents gets expensive fast, and most of the cost comes from how long agents run, not from which model they use. This repo is the workflow I (gmunaro) built around that, translated from Portuguese. I run it inside T3 Code; [`swarm/scoreboard.md`](swarm/scoreboard.md) is the log of those runs, public up to 2026-11-28. Two skills do most of the work:

- **[`swarm`](swarm/SKILL.md)** decides *which model, which effort, which method* before any subagent is launched. It is a routing table of 18 task types, built from my own usage logs.
- **[`panel`](panel/SKILL.md)** decides *which of these 2–4 options* when no test can. Four jurors (Opus, Sonnet, Gemini 4 Neon and Gemini Helium, all at high effort) vote alone, each seeing the options in a different order. The same jury refines a text or plan, and a blind vote between the old and new version decides whether a change is kept.

Everything else here supports those two: the methods swarm routes to, the worker agents it launches, the hook that measures cost, a merge train for projects with many workstreams, and [`CLAUDE.md`](CLAUDE.md), the global instructions everything runs under.

**Five-minute version:** read the diagrams below.

**Since 2026-12-21 all the work runs on two models, Opus 5.6 and Sonnet 5.6.** Haiku and Fable are off every route, and Gemini only votes in the panel. That was my decision, not the result of a measurement: the cost and quality numbers in this repo were measured on the 5.5 models and Fable 5.2, and are kept as history.

`panel` was called `council` until 2026-11-28. I renamed it so it doesn't collide with the `council` skill in [tstack](https://github.com/t3dotgg/tstack), which I also use.

Terms used below:

| Term | Meaning |
|---|---|
| conductor | The main conversation. It plans, delegates, integrates and verifies. |
| worker | A subagent. |
| oracle | A command whose result decides: a test, a typecheck, a build, a benchmark. |
| ladder | What to do when a worker fails: fix the prompt, split the task, climb one step (Sonnet medium, Sonnet high, Opus high, Opus xhigh), or the conductor does it. |
| juror | One model voting on a panel. |
| packet | The question, options and evidence every juror gets, and nothing else. |
| hunch | The option the conductor would pick alone, written down before a panel vote and kept out of the packet. |
| curation | The paid jury for images, audio and video (below). |

## How a task flows

<p align="center"><img src="assets/swarm.svg" alt="swarm: classify the task into one of 18 types; the conductor does it, a Sonnet worker does it, a worker sized by difficulty does it, or the panel decides; an oracle checks the result; on failure climb the ladder one step and retry" width="100%"></p>

Routing rules:

- The conductor stays on one model and effort for the whole task (Opus 5.6, medium). Switching mid-task throws away the prompt cache.
- Every launch names its `model` and `effort`. A `general-purpose` agent with no model inherits the conductor's, which is how they became 22% of all my cost in the history.
- Every worker gets a short job with a ready packet and a turn cap. Reading, research, checks and mechanical edits go to Sonnet at low or medium effort; code starts at the step that matches its difficulty.
- A worker's "done" is never evidence. The conductor reads the diff and the last lines of the oracle's output.
- Opus at xhigh is reserved for SVG art, UI design, hard bugs where Opus high already failed, workstreams going in circles and long unattended tasks. What is known about the 5.6 models, and the sources behind the older rules, are in [`swarm/models.md`](swarm/models.md).

## How a decision is made

<p align="center"><img src="assets/panel.svg" alt="panel: write a hunch first, build one packet, four jurors (Opus, Sonnet and two Geminis) vote alone with the options rotated, count the valid votes in quick or full mode; the result is a decision, a missing fact, a divergence or insufficient" width="100%"></p>

The conductor writes the hunch before the vote. Every panel run logs the hunch next to the result. After 20 runs, if the hunch matched the panel more than 90% of the time, the plan is to run the panel only on decisions that are expensive to undo.

The earlier version weighted many free models by their Artificial Analysis Intelligence Index. Its pipeline still exists in [`panel/free-pipeline.md`](panel/free-pipeline.md), because `curation` uses it to review generation prompts. It now runs with Claude only, one equal vote each until the 5.6 models have a published index; the free models join only with `--free yes`. Text decisions use the jury of four.

## Why it exists

I measured every subagent run in my history with [`hooks/telemetria.mjs`](hooks/telemetria.mjs) `--resumo`, priced at API-equivalent rates (an estimate, not a bill). Through 2026-11-28 ([`hooks/cost-2026-11-28.md`](hooks/cost-2026-11-28.md) has the breakdown by model), so with the previous lineup of Opus 5.5, Fable 5.2, Sonnet 5.5 and Haiku 5.5:

<p align="center"><img src="assets/cost.svg" alt="7,439 subagent runs: an Opus run averaged 4.33 dollars against 4.5 cents for Haiku, about 96 times more; Haiku did 62 percent of the runs for 1.8 percent of the subagent cost; Opus and Fable were 88 percent of it; the main conversation was 60 percent of total cost" width="100%"></p>

| Finding | Number |
|---|---|
| Subagent runs measured | 7,439 |
| Average cost per run, Opus vs Haiku | $4.33 vs $0.045 (about 96×) |
| Haiku's share of runs vs share of subagent cost | 62% of runs, 1.8% of cost |
| Opus and Fable share of subagent cost | 59% and 29% |
| Main conversation (conductor) share of total cost | 60% |
| Main driver of cost | cache re-read on every turn of a long run, not output tokens |

Cost follows how long an agent runs more than which model it is. A 64-minute Fable high run cost $15.41; a 26-minute Opus high run cost $3.45.

So the main conversation plans and stays on one model, workers get short pre-packaged jobs, and a command checks every result.

Dropping Haiku removes the almost-free worker. From 2026-11-20 to 2026-12-21, a `researcher` run cost $0.41 on Sonnet 5.5 high (n=15) against $0.08 on Haiku 5.5 high (n=84). I have not measured the 5.6 lineup yet.

[`swarm/scoreboard.md`](swarm/scoreboard.md) is the raw log behind the routing table: one line per A/B test, escalation, panel run or method, with the outcome and the reason. The lessons at its top are distilled from those lines; the cost lesson there quotes an earlier run of the same command (3,103 subagent runs, through 2026-11-10). The cost numbers come from [`hooks/telemetria.mjs`](hooks/telemetria.mjs).

## Where T3 Code comes in

- **Other providers, only when I ask.** `delegate_task` can hand a task to Gemini 4 Neon or to free models through OpenCode, but no route uses them by default. The panel's two Gemini jurors do not go through T3: they run on the official `agy` CLI. How to call them is in [`swarm/models.md`](swarm/models.md).
- **Visible workstreams.** Large tasks run as T3 threads, each with its own worktree. Every thread reports back to the thread that launched it with `t3_thread_send`, so nothing lives only in its own history ([`swarm/conducting.md`](swarm/conducting.md)).
- **PR waiting without polling.** `babysit-pr` uses `watch_pull_request` instead of sleep loops.
- **tstack.** `CLAUDE.md` adapts [tstack](https://github.com/t3dotgg/tstack)'s `council`, `sol-loop`, `full-send` and `full-stop` to the models I have. With no OpenAI subscription, `council` is one Opus and one Sonnet reviewer, and `/blind-review` replaces `sol-loop`.

## What's in here

### Core

| Path | What it is |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | My global instructions (`~/.claude/CLAUDE.md`). Sets the conductor rules the skills assume. |
| [`swarm/`](swarm/SKILL.md) | Router table, launch rules, prompt template, effort caps, quota handling. References: [`ab.md`](swarm/ab.md) (A/B between agent variants), [`ladder.md`](swarm/ladder.md) (escalation with an oracle), [`models.md`](swarm/models.md) (what is known about Opus 5.6 and Sonnet 5.6, plus the history of Fable and Gemini 4 Neon, with sources), [`conducting.md`](swarm/conducting.md) (large tasks and workstream threads), [`agents.md`](swarm/agents.md) (writing an agent definition), the [scoreboard](swarm/scoreboard.md) and its [archive](swarm/scoreboard-archive.md), and [`scripts/cota.mjs`](swarm/scripts/cota.mjs) (*cota* is Portuguese for quota; it reads the Claude quota from CLIProxyAPI, and its `--hook` mode can refuse launches on retired models; 3 tests). |
| [`panel/`](panel/SKILL.md) | The four-juror vote (Opus, Sonnet and two Geminis, with Claude substitutes), artifact refinement with a blind accept, and [`cold-reader.md`](panel/cold-reader.md) (does an outsider understand this?). [`free-pipeline.md`](panel/free-pipeline.md) and `scripts/` (Node, 65 tests) are the review pipeline that `curation` uses. |

### Methods swarm calls

| Skill | When |
|---|---|
| [`devils-advocate`](devils-advocate/SKILL.md) | Before executing a plan, against a hard bug's hypothesis, or after an expensive panel decision. One Opus agent builds the strongest case against it; Sonnet agents check each objection at the source. |
| [`blind-review`](blind-review/SKILL.md) | Before merging non-trivial code. A fresh reviewer gets only the diff, the acceptance criteria and the commands, never the author's intent. The reviewer's model is never below the author's. |
| [`premortem`](premortem/SKILL.md) | Before a multi-step plan, migration or launch. Four Sonnet agents imagine it failed three months from now, one lens each, and list the causes. |
| [`merge-train`](merge-train/SKILL.md) | Projects with many workstreams and expensive gates. One thread batches ready PRs, runs the gates once on the sum and merges. |

### Media

| Path | What it is |
|---|---|
| [`curation/`](curation/SKILL.md) | A paid jury for images, audio and video. It picks between 2–4 versions of an asset, scores an asset during refinement, and generates new candidates ([`generation.md`](curation/generation.md)). Jurors are weighted by a benchmark for that media type. Includes `data/` (juries, generators, scores, and the research behind each benchmark choice) and `scripts/` (Node, 111 tests; imports `../panel/scripts`). |

### Agents and hook

| Path | What it is |
|---|---|
| [`agents/`](agents) | The six worker definitions swarm launches: `scout`, `researcher`, `auditor`, `implementer`, `reviewer`, and `svg-artist` (Opus at xhigh, for every SVG edit, including the diagrams on this page). |
| [`hooks/telemetria.mjs`](hooks/telemetria.mjs) | A `SubagentStop` hook that logs model, effort and tokens for every subagent. |

### Support skills

| Skill | What it does |
|---|---|
| [`open-pr`](open-pr/SKILL.md) | Opens a concise PR: problem first, then the fix, then what was verified. |
| [`babysit-pr`](babysit-pr/SKILL.md) | Follows a PR until it is green and approved. |
| [`ask`](ask/SKILL.md) | Answers a question without editing anything. |
| [`new-project`](new-project/SKILL.md) | Plans a new project: scope, MVP, default stack. |
| [`t3`](t3/SKILL.md) | Says which phase of Theo Browne's (t3.gg) method the current project is in and what the next step is. |
| [`audit-history`](audit-history/SKILL.md) | Reads past sessions for recurring agent failures and proposes `CLAUDE.md` rules. |
| [`research-videos`](research-videos/SKILL.md) | Researches YouTube videos from their transcripts with agents in parallel. |
| [`unslop`](unslop/SKILL.md) | Cuts AI tells from writing. Third-party: from [cursor/plugins pstack](https://github.com/cursor/plugins/tree/main/pstack) by Lauren Tan, MIT ([license](unslop/LICENSE)). |

Not included: the tstack skills (get them from [t3dotgg/tstack](https://github.com/t3dotgg/tstack)), Matt Pocock's skills I also use, and two personal hooks (phone notifications and a keep-going prompt).

## Using it

1. Copy the skill folders into `~/.claude/skills/` and the files in `agents/` into `~/.claude/agents/`.
2. Merge the sections you want from `CLAUDE.md` into your own `~/.claude/CLAUDE.md`. Do not replace the whole file. It sets what the skills assume: Opus 5.6 at medium effort as the conductor, one task per session, and `/panel` instead of asking the owner when a choice has 2–4 options and no oracle can decide it.
3. Restart Claude Code.

What each part needs:

| Part | Needs |
|---|---|
| `swarm`, the method skills, the agents | Nothing. They are instructions for Claude Code's `Agent` tool. |
| `panel` | Optional: the Antigravity CLI (`agy`), signed in, for the two Gemini jurors. Without it, Opus medium and Sonnet medium take their seats. |
| `swarm/scripts/cota.mjs` | Optional. [CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI) with your Claude accounts, to read the quota buckets. Without it, ignore the quota rules. To refuse launches on Haiku, Fable and Claude models older than 5.6, register `cota.mjs --hook` as a `PreToolUse` hook and create `~/.claude/cota/so-5-6.ativa`; that part does not need the proxy. |
| Gemini 4 Neon as a worker | Optional and off by default. T3 Code with an Antigravity provider. |
| `hooks/telemetria.mjs` | Optional. Register it as a `SubagentStop` hook in `~/.claude/settings.json` to get the per-subagent cost log. Its flags keep their Portuguese names (`--resumo`, `--sem-condutor`, `--desde`) because the skills cite them. |
| `panel/free-pipeline.md` and `panel/scripts` | Only for `curation`: T3 Code's `delegate_task` and CLIProxyAPI at `http://127.0.0.1:8317/v1`. With `--free yes`, also a local OpenCode server with a free-only guard plugin (not included). |
| `curation` | An OpenRouter key and the panel scripts. **It spends money**: it calls paid models, estimates the cost before a run and refuses to start if the projection is above the cap (`--cap 3`, in dollars). |
| `audit-history`, `research-videos`, `merge-train` | Editing first. They contain my paths or machine names. |
| `ask`, `t3`, `research-videos` | Editing first if you don't want answers in Brazilian Portuguese, which is what my setup asks for. |

## How these texts were checked

The originals are in Portuguese.

| Files | Check | Result |
|---|---|---|
| `swarm`, the old `council`, `CLAUDE.md`, the first README (2026-11-08) | Translated, then refined by the old weighted council for 3 rounds (each round: the jurors score the text 1–10, vote on each proposed fix, and the approved fixes are applied) | Weighted means of 8.17 to 8.53 out of 10. The target was 9, and no piece reached it. |
| Syncs on 2026-11-09, 2026-11-11 and 2026-11-28 | Translated against the current Portuguese source, file by file | Tests pass (panel 63, curation 109). A script compares every number in each English file with its source; the only differences are date formats and private paths that were removed. |
| Sync on 2026-12-21 (Opus 5.6 and Sonnet 5.6 only) | Same file-by-file translation; the three diagrams updated and rendered; one blind review of the diff by a fresh Opus agent | Tests pass (panel 65, curation 111, quota script 3). The two Gemini jurors joined after that review: tested with two synthetic votes each, not with a real panel. Not run yet with the 5.6 models: a real panel vote and a paid curation round. Log lines after 2026-11-28 were left out. |
| This README (2026-11-28) | Rewritten, then one `panel` refinement round: the trio listed problems, I checked each at the source and applied the confirmed fixes, then a blind vote compared the new version with the draft | Trio scores on the draft: 6–8 out of 10. The first blind vote went 2–1 to the draft, because the new cost numbers had no file behind them yet; after adding [`hooks/cost-2026-11-28.md`](hooks/cost-2026-11-28.md) and redrawing `cost.svg`, fresh jurors chose the new version 3–0. |

Built on Windows 11 with Claude Code in T3 Code. Until 2026-12-20: Opus 5.5 as conductor; Fable 5.2, Opus 5.5, Sonnet 5.5 and Haiku 5.5 as workers. Since 2026-12-21: Opus 5.6 as conductor; Opus 5.6 and Sonnet 5.6 as workers, chosen by the swarm table; Gemini 4 Neon and Gemini Helium as panel jurors.
