---
name: merge-train
description: Batch merge train. A queue of PRs, gates chosen by the files that change, a queue of heavy gates on t3-lab and a measurement of how long a PR takes. Use in a project that already has a train, batches or gates on t3-lab, and when the owner wants to set up or speed up that pipeline in a project.
---

# Merge train

Each workstream opens a PR. A single thread, the train, gathers the ready PRs into a batch, runs the gates once on the sum and merges. A gate is a named verification command, like `p0` for formatting, lint and tests.

The repo's CLAUDE.md overrides this skill: commands, times and per-path rules live there and in the repo's scripts. The model in use is Surto, the owner's game (the "Merge train" section of its CLAUDE.md and its `lab/` folder).

Identifiers from Surto's scripts and from the lab tool stay in Portuguese below, because they are the real names: `lote` is batch, `portao`/`portões` is gate/gates, `barato` is cheap, `fila` is queue, `vez` is turn.

Read "Workstream" or "Train", depending on your role; "Setting up" in a new repo; "Measuring" to speed it up.

**When to adopt.** Several workstreams open PRs against the same master **and** the gates are expensive (in Surto, a batch spends about 2 h of machine time). With a single workstream, or gates of a few minutes, run every gate on each PR and merge directly.

## Roles

- **Workstream.** A thread with its own worktree, branch and PR. It runs the cheap check, opens the PR, notifies the train and moves on to the next task.
- **Train.** The only thread that merges into master. It builds the batch, runs the gates, integrates and finds the culprit when the sum fails.
- **Conductor.** Launches the workstreams, decides the queue order and the exceptions, and follows up on a workstream that stopped without reporting.

The common brief is a single file, maintained by the conductor and cited in every brief: which machine each gate runs on, the train's thread id, the conductor's id and the rules of "Workstream". The conductor's id is also kept in a file at the repo root (`.condutor` in Surto).

## Setting up in a new repo

Copy Surto's scripts and replace what is specific to it.

1. **Gates with a JSON line.** Each gate is a command that exits with 0 if it passed and prints a JSON on the last line, also when it fails: `{"portao":"p0","ok":true,"segundos":41,"espera_s":0,"maquina":"lab"}` (gate, ok, seconds, seconds waited, machine), with `"erro":"<reason>"` on a failure. Whoever checks reads that line, and the log only with `"ok":false`.
2. **Gate table** in the repo's CLAUDE.md: what each one checks, the command, the machine and the time, taken from the `segundos` field of a run.
3. **Gates from the paths.** `portoes-do-lote.sh <base> <head>` matches each file of the diff with a rule and prints the gates in order, with the reason on stderr. A docs-only diff asks for the cheap gate; a file with no rule asks for all of them. Test those two cases. The workstream's cheap check is another per-path script (`lab/barato.sh`).
4. **Queues**, one per contended resource ("Queues" section), each with its own test.
5. **"Merge train" section** in the repo's CLAUDE.md and the common brief. Done when a workstream launched with only the brief opens a PR and notifies the train.
6. **Measurement** of how long a PR takes, before changing anything else.

## Workstream

- **Before the PR, run the cheap check** (in Surto, `bash lab/barato.sh origin/master`): the fast gate, plus the fmt, the lint and the tests of each part touched. It is a script, not a list, so nobody forgets a part. A short gate that depends on the changed code goes into it, even if it looks like it belongs to another area.
- **A heavy gate** runs once, on the batch. In the workstream, only when it is the proof of the PR (a performance measurement), when the PR re-records a golden file on purpose or when the train sent the PR back because of it.
- **Open the PR** with the JSON lines of what ran and what was left unrun. Notify the train with `t3_thread_send`, with the number, the sha and the gates, and move on.
- **Bring in master** only when the train reports a conflict. If the conflict is with a PR in the chain that has not gone in yet, merge its head.
- **Golden files.** Re-record on your branch when the change alters the result on purpose, and say why. If another PR touched the same golden file or version, carry on without a rebase: the train re-records once on the sum.

## Train

The train is continuous: the batch starts as soon as one PR is ready. The next batch grows out of the previous one (`lote-<n+1>` from `lote-<n>`), forming a chain, and **only the tip runs the gates**, because it contains all of them. A new PR becomes the new tip and runs right away, even with the previous one still running.

1. **Build.** Create `lote-<n>` and merge the ready PRs in queue order. `git merge-tree --write-tree lote-<n> <PR head>` exits with 1 on a conflict: that PR goes back to its workstream, and the rest carries on. A conflict only in a golden file or version is yours (step 2) and does not go back. At each new tip, also check the open PRs outside the chain (`lab/conflitos.sh <tip>`) and notify right away the workstream that conflicts outside golden files and version.
2. **A golden file or version** that more than one PR changes is yours: one commit on `lote-<n>`, with the version bumped before the re-recording, because screenshots show the number. The re-recording runs together with the batch's gates (`p5:atualizar`). A screenshot that changed outside the expected list goes to the workstream, to confirm before the commit.
3. **Cheap check on the tip**, against master and with the train's priority, before the heavy ones: the sum fails what each PR passes alone. If it failed: bisect with only the check that failed (`--so <check>`), send the culprit back and build the tip without it.
4. **Batch gates:** the ones from `portoes-do-lote.sh origin/master lote-<n>`. Save each output in `<scratch>/lote<n>-portoes/<gate>.log`, the source for the measurement.
5. **Passed:** integrate the chain up to that tip, PR by PR, with `gh pr merge <pr> --merge --match-head-commit <tested sha> --subject "lote-<n>: #<pr> (<summary>)"`. Your commit from step 2, and a PR that only conflicts in those files, go in last, in a PR from `lote-<n>` itself. Done when `git rev-parse origin/master^{tree}` equals `git rev-parse lote-<n>^{tree}`; if they differ, stop and tell the conductor.
6. **Failed:** read the `erro` field. An environment failure (busy port, exhausted queue, locked device): fix it and run the same gate. A code failure: test the batch in the middle of the chain (or half the PRs, if there is only one batch) and keep splitting until the culprit, which goes back to its workstream with the output; the batches above are rebuilt without it. If each PR passes alone and only the sum breaks, the culprit is the last one in the queue. After the fix, rerun only the gates from `portoes-do-lote.sh <old tip> <new tip>`.

Note each decision with its time in `<scratch>/fila.txt`: the PR, the sha, the batch and who held what back.

**Archiving threads.** At each integrated batch and when the queue empties, archive the project's threads that have finished (`t3_thread_list` with `projectId`, `settled:false` and `includeSubagents:true`, paginating; `t3_thread_organize` with `action:"settle"`). The train's, the conductor's, the ones that are running, waiting, starting, preparing or queued, and a workstream with an open PR or that reported it is waiting for something all stay. An archived thread comes back by itself when it receives a message.

## Queues

Each contended resource (lab, the PC's CPU, GPU, device) has a queue, and a heavy command only runs through it.

- The call blocks until its turn and returns the wait in `espera_s`.
- The slot holds a lock or the owner's PID, and the queue takes back the slot of a dead process.
- The train goes to the front through a variable only it uses (`SURTO_FILA=trem`); the workstreams go in arrival order. The wait ceiling is long (4 h in Surto). Exiting on the ceiling means a stuck machine: see who holds the lock and tell the conductor, instead of repeating the gate.
- The queue tool runs at the `origin/master` version, not the one in the caller's tree, so a fix applies to everyone without a rebase. `SURTO_FILA_LOCAL=1` runs the tree's version, to test the change. Keep its inputs and outputs stable.
- On the PC, limit slots and jobs (in Surto, 2 commands with 4 jobs, on 12 threads) and give each worktree its own build directory. On taking the slot, the queue prunes the disk below a limit: first the builds of closed workstreams, then the oldest ones, never those of whoever is running or waiting.

Models in Surto: `lab/portao.sh`, `lab/fila.sh`, `lab/lab.sh`, `lab/pc-vez.sh`, `lab/gpu-vez.sh`, and the tests `lab/fila-teste.sh` and `lab/pc-poda-teste.sh`.

## Lab admission

t3-lab (`ssh t3-lab`, 8 cores, RTX 3060) serves three projects. Heavy CPU gates go there, always through the project's gate and never as a loose build. In Surto, `lab/lab.sh` copies the tree and calls `lab/portao.sh`; each worktree uses its own copy (`SURTO_DEST=<projects dir>/surto-<name>`).

`lab-vez` does the admission: a gate goes in when the measured average usage of what is already running, plus its own, fits in the machine. Ask for all of a batch's gates at once, and it decides how many run together. The full reference is in the README of its own private repo.

- **Run:** `lab-vez <project> <gate> [options] -- <command...>`. It exits with the command's code, or with 3 and `"erro":"fila: tempo esgotado"` (queue: timed out). The command receives `LAB_VEZ_ESPERA_S`.
- **Stable gate name:** the estimate is the average of the last 5 runs that passed with that name. With no history, it counts 4 cores and 4 GB, or `--estimativa cpu=N,ram=MB,gpu=PCT,vram=MB`.
- **Declare only what it does not share:** `--exclusivo` (performance measurement); `--grupo <name>` (fixed port, GPU, device); `--prio 0` (only the train); `--fixa` with `--estimativa` (a job that grows when the lab is idle); `--convive <file>` (an old `flock` lock still in use).
- **Look:** `lab-vez estado` and `lab-vez historico <project> [<gate>]`.
- **Changing the tool:** a PR in its repo with `bash teste.sh` passing in the lab; it merges without a train.

## Physical device

A gate that depends on a connected and unlocked device is optional: no PR or batch waits for it. The mandatory part is the one that runs without a device (in Surto, the APK build with the lint). With the device available, run through the queue and attach the result; without it, write in the PR "<device>: did not run (optional)".

## Measuring

Measure before and after each change to the pipeline: the PR's time, from opened to merged, as mean and median, over `gh pr list --state merged --limit 40 --json number,createdAt,mergedAt`.

To know where to act, split the time into components with the gate logs and `fila.txt`, and attack the biggest one. In Surto, with a mean of 6.44 h per PR, the waits added up to 4.24 h against 1.89 h of gates running: removing waits paid more than speeding up a gate.
