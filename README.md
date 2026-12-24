# My Claude Code setup

The global instructions, skills and agents I (gmunaro) use with Claude Code inside T3 Code, translated from Portuguese. It is small on purpose: a 2 KB `CLAUDE.md`, a few skills and six agent definitions, all on Opus 5.6 and Sonnet 5.6.

## What changed on 2026-12-23

This repo used to be about two skills: `swarm`, which routed each task to a model, and `panel`, a jury of models that voted when no test could decide. I retired both, along with the skills around them, and cut `CLAUDE.md` from 11 KB to 2 KB.

- **`panel`:** the jury disagreed with the main conversation's own pick in 25% of 285 decisions, but nothing in the log showed that its choice was better. Now the agent decides what is cheap to undo and asks me about what is expensive.
- **`swarm`:** with only two models left, most of the routing table had nothing to route. What remains is one line in `CLAUDE.md`: use subagents only for parallel work or for reading that would fill the context.

The last version with everything, including the public log of runs, is at [`454aa31`](https://github.com/gmunaro/claude-skills/tree/454aa31). I have not measured whether the smaller setup gives better results.

## What's in here

| Path | What it is |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | My global instructions (`~/.claude/CLAUDE.md`), without two lines about accounts and audio on my PC. |
| [`blind-review`](blind-review/SKILL.md) | Before merging non-trivial code: a fresh reviewer gets only the diff, the acceptance criteria and the commands, never the author's intent. |
| [`babysit-pr`](babysit-pr/SKILL.md) | Follows a PR until it is green and approved. |
| [`merge-train`](merge-train/SKILL.md) | For projects with many workstreams and expensive gates: one thread batches the ready PRs, runs the gates once on the sum and merges. |
| [`curation`](curation/SKILL.md) | A paid jury for images, audio and video. It picks between 2–4 versions of an asset, scores one, or generates new candidates ([`generation.md`](curation/generation.md)). |
| [`agents/`](agents) | Six subagent definitions: `scout`, `researcher`, `auditor`, `implementer`, `reviewer` and `svg-artist`. |
| [`hooks/telemetria.mjs`](hooks/telemetria.mjs) | A `SubagentStop` hook that logs the model, effort and tokens of every subagent. |
| [`swarm/scripts/cota.mjs`](swarm/scripts/cota.mjs) | Reads the Claude quota (*cota* in Portuguese) from CLIProxyAPI. With `--hook`, it refuses launches on retired models. |
| [`panel/`](panel/pipeline.md) | What `curation` still uses from the old panel: the scripts, the [review pipeline](panel/pipeline.md), its [free-model variant](panel/free-models.md) and the [cold reader](panel/cold-reader.md), which checks whether an outsider understands something. |

`swarm/` and `panel/` keep their old names because the scripts are called by path.

Not included: `file-pr` and `full-send`, from [tstack](https://github.com/t3dotgg/tstack) (in my copy, `full-send` calls `blind-review` for feedback); `grilling`, by Matt Pocock; and two personal hooks.

## What subagents cost

Measured with [`hooks/telemetria.mjs`](hooks/telemetria.mjs) `--resumo` through 2026-11-28, on the previous models (Opus 5.5, Fable 5.2, Sonnet 5.5 and Haiku 5.5), at API-equivalent prices, which are an estimate and not a bill. The breakdown is in [`hooks/cost-2026-11-28.md`](hooks/cost-2026-11-28.md). I have not measured the 5.6 models yet.

<p align="center"><img src="assets/cost.svg" alt="7,439 subagent runs: an Opus run averaged 4.33 dollars against 4.5 cents for Haiku, about 96 times more; Haiku did 62 percent of the runs for 1.8 percent of the subagent cost; Opus and Fable were 88 percent of it; the main conversation was 60 percent of total cost" width="100%"></p>

Cost follows how long an agent runs more than which model it is, because every turn re-reads the whole context. A 64-minute Fable high run cost $15.41; a 26-minute Opus high run cost $3.45.

## Using it

1. Copy the skill folders you want into `~/.claude/skills/` and the files in `agents/` into `~/.claude/agents/`. `curation` also needs `panel/`.
2. Take what is useful from `CLAUDE.md` into your own. Don't replace the whole file.
3. Restart Claude Code.

| Part | Needs |
|---|---|
| `blind-review`, the agents | Nothing else. |
| `babysit-pr` | The `gh` CLI. |
| `merge-train` | Editing first: it describes my projects' scripts and my lab machine. |
| `curation` | Node 24, an OpenRouter key and `panel/`. **It spends money**: it estimates the cost before a round and refuses to start above the cap (`--cap 3`, in dollars). The prompt review also needs T3 Code and [CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI). |
| `hooks/telemetria.mjs` | Registering it as a `SubagentStop` hook in `~/.claude/settings.json`. Its flags have Portuguese names (`--resumo`, `--desde`, `--sem-condutor`). |
| `swarm/scripts/cota.mjs` | CLIProxyAPI, to read the quota. To refuse Haiku, Fable and Claude models older than 5.6, register `cota.mjs --hook` as a `PreToolUse` hook and create `~/.claude/cota/so-5-6.ativa`; that part does not need the proxy. |

Tests: `node --test panel/scripts/*.test.mjs curation/scripts/*.test.mjs swarm/scripts/*.test.mjs`. They use a simulated network and spend nothing.
