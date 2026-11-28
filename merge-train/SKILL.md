---
name: merge-train
description: Batch merge train. A queue of PRs, gates chosen by the files that change, a queue of heavy gates on t3-lab and a measurement of how long a PR takes. Use in a project that already has a train, batches or gates on t3-lab, and when the owner wants to set up or speed up that pipeline in a project.
---

# Merge train

The integration pipeline for a project with several workstreams. Each workstream opens a PR. A single thread, the train, gathers the ready PRs into a batch, runs the gates once on the sum and merges. A gate is a named verification command, like `p0` for formatting, lint and tests.

The repo's CLAUDE.md overrides this skill. Commands, times and per-path rules live there and in the repo's scripts. The example in use is Surto, the owner's game, in the "Merge train" section of its CLAUDE.md and in its `lab/` folder. In a new repo, copy the scripts from there and replace what is specific to Surto.

Identifiers from Surto's scripts and from the lab tool stay in Portuguese below, because they are the real names: `lote` is batch, `portao`/`portões` is gate/gates, `barato` is cheap, `fila` is queue, `vez` is turn.

In a repo that already has the pipeline, read "Workstream" or "Train", depending on your role. To set it up, follow "Setting up in a new repo". To speed it up, start with "Measuring".

## When to adopt

Adopt it when both conditions hold: several workstreams open PRs in parallel against the same master, and the gates are expensive. In Surto, a batch spends about 2 h of machine time and competes for the GPU and the lab.

With a single workstream, or with gates that add up to a few minutes, run every gate on each PR and merge directly, with `open-pr` and `babysit-pr`. The JSON line and the per-path gate script are useful to a small project even without a train.

## Roles

- **Workstream.** A thread with its own worktree, branch and PR. It runs the cheap check, opens the PR, notifies the train and moves on to the next task.
- **Train.** A single thread, the only one that merges into master. It builds the batch, runs the gates on the sum, integrates and finds the culprit when the sum fails.
- **Conductor.** The main conversation. It launches the workstreams, decides the queue order and the exceptions, such as dropping a gate or making it optional, and follows up on a workstream that stopped without reporting. The conductor leaves the merging to the train.

The common brief is a single file, which the conductor maintains and every workstream brief cites. It says which machine each gate runs on, the train's thread id, the conductor's id and the rules of the "Workstream" section. The conductor's id is also kept in a file at the repo root (`.condutor` in Surto). Example: `brief-comum-surto.md`.

## Setting up in a new repo

1. **Gates with a JSON line.** Each gate is a single command, which exits with 0 if it passed and prints a JSON on the last line, also when it fails. Example: `{"portao":"p0","ok":true,"segundos":41,"espera_s":0,"maquina":"lab"}` (gate, ok, seconds, seconds waited, machine), with `"erro":"<reason>"` on a failure. Whoever checks reads that line, and the log only when it says `"ok":false`. Done when each gate runs from one command and the line comes out in both cases.
2. **Gate table** in the repo's CLAUDE.md, with what each gate checks, the command, the measured time and the machine. Done when every time in the table came from the `segundos` field of a run.
3. **Gates from the paths.** The script `portoes-do-lote.sh <base> <head>` reads `git diff --name-only <base>...<head>`, matches each file against a per-path rule and prints the gates on one line, in the order they run. The reason for each group goes to stderr. A docs-only diff asks for the cheap gate, and a file no rule covers asks for all of them. The rules live in the script's header, and the CLAUDE.md points to it. Model: Surto's `lab/portoes-do-lote.sh`. The workstream's cheap check ("Workstream" section) is another per-path script, with `lab/barato.sh` as the model. Done when those two cases return what is expected.
4. **Queues**, one per contended resource, with the properties in the "Queues" section. Done when each queue's test passes.
5. **"Merge train" section** in the repo's CLAUDE.md, with the workstream rules and the train steps written in the project's commands, and the common brief. Done when a workstream launched with only the brief opens a PR and notifies the train.
6. **Measurement** of how long a PR takes, following the "Measuring" section, before changing anything else.

## Workstream

- Before the PR, run the cheap check: a script that chooses by the files that change, like `portoes-do-lote.sh`, the fast gate plus the fmt, the lint and the tests of each part it does not cover, and prints a JSON line with what ran. In Surto, `bash lab/barato.sh origin/master` always runs P0 and, depending on the diff, the short sim and network gates on the PC (P1, P8, P9 and P10, 1 to 3 min each) and the tests of `motor/` and `cf/`. A short gate that depends on the changed code goes into the cheap check, even if it looks like it belongs to another part: P10, a network gate, failed on the sum because of a sim PR. The cheap check is a script, and not a list in the CLAUDE.md, because a list lets you forget the part the fast gate does not cover: in Surto, a batch failed in the lab, about 1 h later, on an engine test the workstream had not run. The heavy gates run once, on the batch, because repeating them in the workstream cost more than the failure they prevented. Run a heavy gate in the workstream only in three cases:
  - it is the proof of the PR, like the performance measurement in a performance change;
  - the PR re-records a golden file on purpose;
  - the train sent the PR back because of that gate.
- Open the PR with the cheap check's JSON line, the line of each heavy gate that ran and what was left unrun. Notify the train with `t3_thread_send`, at the id the common brief gives, with the PR number, the sha and the gates that ran, and move on.
- Bring in master only when the train tells you that the `git merge-tree` of your PR had a conflict. If the conflict is with a PR that is in the chain and has not reached master yet, merge that PR's head.
- Re-record a golden file on your branch when your change alters the result on purpose, and say why in the PR. If another PR touched the same golden file or bumped the same version number, carry on without a rebase, because the train re-records and bumps once on the sum. A rebase done only for that repeats the workstream's gates and goes stale again on the next merge.

## Train

1. Create `lote-<n>` from master and merge the ready PRs into it, in queue order. `git merge-tree --write-tree lote-<n> <PR head>` exits with 1 on a conflict. That PR goes back to its workstream, and the rest carries on. At each new tip, also check the open PRs that are still outside the chain, with a script that runs each one through merge-tree against the tip and points out the PRs inside it that they conflict with (in Surto, `lab/conflitos.sh <tip>`). Notify the workstream of each conflicting PR right away. Without that notice, the conflict only shows up when the PR reaches the batch, hours after it was opened. A conflict only in a golden file is yours (step 2) and does not go back.
2. If more than one PR in the batch re-records the same golden file or bumps the same version, re-record and bump once, in a commit of your own on `lote-<n>`. The re-recording goes together with the batch's gates, as a gate with an argument (in Surto, `p5:atualizar` in `lab.sh lote`), and not in a separate run before them. A conflict only in those files is yours, and you resolve it in that commit. Bump the version in a commit before the re-recording, because a screenshot that shows the version number records the old number if the order is reversed (in Surto, the Settings screenshots of batch 55 came out with version 34 and were re-recorded in batch 56). Compare the re-recorded screenshots with the list the workstream expected, and send the workstream the ones outside it, to confirm before the commit (in Surto, in batch 61, the first run of `p5:atualizar` on the batch changed 19 screenshots, 12 expected and 7 of Settings only in the hover highlight, which the workstream confirmed).
3. Before asking for the heavy gates of a new tip, run the workstream's cheap check on it, against master and with the train's priority. The sum fails in the cheap check what each PR passes alone: in Surto, a test in one PR expected a file at version 3, and another PR wrote it at version 5. If it failed, the tip stays out of the lab. Bisect the chain with only the check that failed (in Surto, `--so <check>`), send the culprit back to its workstream and build the tip without it. That bisection takes minutes; the same failure in the heavy gates costs a whole cycle of the tip (in Surto, 1 to 2 h with almost 20 PRs).
4. Run on the sum the gates from `portoes-do-lote.sh origin/master lote-<n>`, with the train's priority in the queue. Save each one's output in `<scratch>/lote<n>-portoes/<gate>.log`, which is the source for the measurement.
5. If it passed, integrate each PR in order, with `gh pr merge <pr> --merge --match-head-commit <tested sha> --subject "lote-<n>: #<pr> (<summary>)"`, which refuses a PR that changed after the test; the `lote-<n>` prefix on the merge keeps the batch readable in `git log --first-parent`. What that command does not integrate by itself, which is your commit from step 2 and a PR that conflicts with another only in that step's files, goes in last, in a PR from `lote-<n>` itself. GitHub marks as merged every PR whose head is in it. Done when `git rev-parse origin/master^{tree}` equals `git rev-parse lote-<n>^{tree}`. If they differ, stop and tell the conductor.
6. If it failed, read the `erro` field. An environment failure, like a busy port, an exhausted queue or a locked device, calls for fixing the environment and running the same gate again. A code failure calls for bisection. Split the batch in half until you find the culprit, which goes back to its workstream with the gate's output, and the rest carries on. If each PR passes alone and only the sum breaks, the culprit is the last one in the queue. When the fix reaches a failed tip, rerun only the gates from `portoes-do-lote.sh <old tip> <new tip>`. The ones that passed on the old tip still count, because the fix did not touch what they check: in Surto, the fix to a cf test did not redo the sim gates or the engine gates.

The train is continuous: the batch starts as soon as one PR is ready, without waiting for others to pile up. With admission by usage ("Lab admission" section), a batch of 1 PR costs almost the same as one of 5. The next batch grows out of the previous one (`lote-<n+1>` from `lote-<n>`), and that forms a chain. With a chain of batches, test the tip: the batches in the chain that have not run yet do not run the gates, only the tip, which contains all of them. A PR that becomes ready becomes the new tip, which goes through the conflict notice and the cheap check (steps 1 and 3) and runs right away, even with the previous tip still running, because the queue shares the machine. When a tip passes, integrate the chain up to it, in order. When it fails, run the batch in the middle of the chain and keep splitting until you find the culprit, which goes back to its workstream. The batches above the culprit are rebuilt without it. Note each decision on one timestamped line in `<scratch>/fila.txt`, with the PR, the sha, the batch and who held what back. The measurement reads that file.

## Archiving the threads that finished

At each integrated batch and whenever the queue empties, the train archives the project's threads that have finished, so the thread dashboard shows only what is alive (in T3, `t3_thread_list` with the `projectId`, `settled:false` and `includeSubagents:true`, paginating, and `t3_thread_organize` with `action:"settle"` on each one). Archive every thread with status completed, interrupted, failed, cancelled or idle, except:
- the train's own thread and the conductor's;
- one that is running, waiting, starting, preparing or queued;
- the workstream of a tip with an open PR, or one that reported it is waiting for something, until the PR goes in or the notice is answered.

An archived thread that receives a message comes back by itself, and can be archived again on the next pass. One that returns "still running" is left for the next pass.

## Queues

Each contended resource (the lab, the PC's CPU, the GPU, a device) has a queue, and a heavy command only runs through it.

- The call blocks until its turn and returns the wait in the JSON, in `espera_s`. An agent that waits in a loop re-reads the cache on every turn, and a call that blocks does not.
- Whoever dies releases the turn. The slot holds a lock or the owner's PID, and the queue takes back the slot of a dead process.
- The train goes to the front through a variable only it uses (`SURTO_FILA=trem`), and the workstreams go in arrival order. The wait ceiling is long (4 h in Surto), so nobody loses their place. Exiting on the ceiling means a stuck machine. In that case, see who holds the lock and tell the conductor, instead of repeating the gate.
- The queue tool runs at the `origin/master` version, and not at the version in the caller's tree. That way a fix to the queue applies to every workstream at the merge, without a rebase. The script compares its own blob with `git rev-parse origin/master:<path>` and, if it differs, executes the master version, kept in a cache by hash. For the remote machine, whoever copies the tree sends the master version along. A variable (`SURTO_FILA_LOCAL=1`) runs the tree's version, to test the change. Keep the queue's inputs and outputs stable, because old trees load the new version.
- On the PC, limit the slots and the jobs (in Surto, 2 commands with 4 jobs each, on 12 threads) and give each worktree its own build directory. On taking the slot, the queue prunes the disk below a free-space limit. The builds of closed workstreams go first and then the oldest ones, and the builds of whoever is running or waiting stay.
- Each queue has a test with fake folders, like `lab/fila-teste.sh` and `lab/pc-poda-teste.sh`.

Models in Surto: `lab/portao.sh` (or the `lab/fila.sh` it loads), `lab/lab.sh`, `lab/pc-vez.sh` and `lab/gpu-vez.sh`.

## Lab admission

t3-lab (`ssh t3-lab`, 8 cores, RTX 3060) serves three projects: Surto, Dawnbringer (Godot) and a render-farm project, whose render queue runs in the lab itself. Send the heavy CPU gates there and keep on the PC what the lab does not run. Always run through the project's gate, and never a loose build in the lab. In Surto, `lab/lab.sh` copies the PC's tree by `tar` and `ssh` and calls `lab/portao.sh` there, which takes the queue and runs the gate. Each worktree uses its own copy (`SURTO_DEST=<projects dir>/surto-<name>`).

The principle of admission is that a gate goes in when the sum of the measured average usage of what is already running, plus its own, fits in the machine. It replaces the single lock per project, in which a one-core gate holds all 8 and one project does not see the load of the other two. The tool belongs to the whole lab, and the train still goes first inside it.

The tool is `lab-vez` (its own private repo; in the lab, the `lab-vez` command, with the clone pulled by cron every 10 min and the state in its own directory). The repo's README is the full reference.

- **Run:** `lab-vez <project> <gate> [options] -- <command...>`. It blocks until its turn, runs and exits with the command's code. With the wait exhausted, it exits with 3 and a JSON line with `"erro":"fila: tempo esgotado"` (queue: timed out). The command receives `LAB_VEZ_ESPERA_S`, to put `espera_s` in the gate's JSON line.
- **Usage is not declared: the tool measures it.** On each run, it records the average cores, the peak RAM, the GPU and the VRAM in `historico/<project>/<gate>.tsv`. The estimate is the average of the last 5 runs that passed. That is why the gate's name has to be stable. A gate with no history goes in as 4 cores and 4 GB, or by `--estimativa cpu=N,ram=MB,gpu=PCT,vram=MB`.
- **The gate declares only what it does not share:**
  - `--exclusivo`, for a performance measurement;
  - `--grupo <name>`, for a fixed port, the GPU or a device (`--grupo gpu`, `--grupo porta3541`);
  - `--prio 0`, only for the train;
  - `--fixa` with `--estimativa`, for the job that grows when the lab is idle (Surto's P4), which would otherwise inflate its own average;
  - `--convive <file>`, while an old `flock` lock is still in use.
- **Look:** `lab-vez estado` gives a JSON with the capacity, the live usage, who is running and who is waiting. `lab-vez historico <project> [<gate>]` gives the measured runs.
- **In a new project:** pass each heavy gate through `lab-vez` and ask for all of a batch's gates at once. It decides how many run together. A project that runs outside it only enters the count as load measured live, and the lab does not see it in the queue.
- **Changing the tool:** open a PR in the `lab-vez` repo with `bash teste.sh` passing in the lab. The merge goes without a train.

## Physical device

A gate that depends on a device that is on and unlocked is always optional, and no PR, batch or done condition waits for it. The mandatory gate is the part that runs without a device (in Surto, the APK build with the lint). With the device available, run through its queue and attach the result. Without it, carry on and write in the PR "<device>: did not run (optional)". In Surto, the wait for the Poco phone added up to 17.8 h over 11 batches before this rule.

## Measuring

Measure before and after each change to the pipeline. The measurement is the PR's wall-clock time, from opened to merged, as mean and median, over `gh pr list --state merged --limit 40 --json number,createdAt,mergedAt`. The script `depois.sh` does that calculation for the PRs merged after a date and compares it with the earlier numbers.

To know where to act, split the time into components. The logs from the train's step 4 give each run (the `segundos` of the JSON line and the file's date, which is the end of the run), and `fila.txt` says who held each PR back. The method is in `medida-geral.md`.

Before, a Surto PR took 6.44 h on average (median 5.16 h): 2.04 h stopped inside the batch with no gate running, 1.89 h with gates running, 1.58 h held by the workstream, 0.62 h in the train's queue and 0.28 h repeating gates. The current target is 3 times faster.

Attack the biggest component first. In Surto, the three waits added up to 4.24 h, more than double the 1.89 h of gates running, and so removing waits pays more than speeding up a gate. Claim the gain only with the after number.
