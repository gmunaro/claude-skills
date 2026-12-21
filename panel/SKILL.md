---
name: panel
description: Jury of four votes (Opus, Sonnet, Gemini Neon and Gemini Helium) to choose between 2 and 4 options with no oracle, and artifact refinement by jury critique and blind decision. Use on /panel, on a non-trivial choice with no oracle, on a "for the owner to decide" point with options, to improve an artifact through rounds, or to find out whether an outsider understands something (cold reader).
---

# Panel

## Triage

Record the route and the reason:

- **Decision.** 2 to 4 options of one sentence each, with no command that decides. Goes to "Decision panel".
- **Fact or oracle.** A fact goes to the source; a change with a decisive test uses the test (A/B or ladder from `swarm`). The panel does not run.
- **Comprehension.** Does an outsider understand the artifact, and can they act on it? Follow [cold-reader.md](cold-reader.md).
- **Refinement.** Improve an artifact through rounds. Goes to "Artifact refinement".

Rules:

- Run it on your own and show the result, without asking the owner whether you may.
- A trivial choice (name, text, format) the conductor decides. An open question gets its options closed first.
- Don't wait on the owner. A "for the owner to decide" point with options goes to the panel; a fact goes to the source. The owner is awaited only for a credential, a captcha, an irreversible external action outside the plan, or `divergence`.
- `full` mode when the decision is expensive to undo: it touches production data, a public contract or a paid vendor, or reverting costs more than ~1 day. Otherwise, `quick`.

## Decision panel

1. **Hunch.** Before launching, write to `hunch.txt` (working folder) the option you would choose on your own. It stays out of the packet.
2. **Packet.** Question, options with an id and one sentence each, evidence (facts and excerpts) and response format. If facts are missing, a `scout` or `researcher` gathers them first; check at the source every "the repo doesn't have X". No preference of yours and no authorship of the options; if you authored one, a Sonnet agent builds the evidence without knowing which. Format:

   ```json
   {"vote": "A", "reasons": ["fact from the evidence that supports the vote"], "missing": ""}
   ```

   `vote` is the id of an option, or `X` when a fact is missing, described in `missing`.
3. **Jury.** Four jurors in parallel (owner, 2026-12-21): `opus` high and `sonnet` high through `Agent`, with explicit `model` and `effort`; Gemini 4 Neon high and Gemini Helium high through the `agy` CLI. If `agy` fails, refuses for quota or takes more than 5 min, `opus` medium replaces Neon and `sonnet` medium replaces Helium; state the swap in the result. The packet goes to Google: with a secret or third-party personal data, use the two Claude substitutes.

   Each Gemini runs in a new folder that holds only the `packet.txt` of its rotation (a file, because a long packet does not fit on the command line), and the vote comes out in the `structured_output` field:

   ```sh
   cd <juror folder> && agy -p "Read packet.txt in this folder and answer exactly what it asks. Read nothing else and run no command." --model gemini-4-neon-high --mode plan --print-timeout 280s --output-format json --json-schema '{"type":"object","properties":{"vote":{"type":"string"},"reasons":{"type":"array","items":{"type":"string"}},"missing":{"type":"string"}},"required":["vote","reasons","missing"]}' > vote.json
   ```

   Helium is `--model gemini-helium-high`. Each juror receives the options in rotated order (A,B,C; B,C,A; C,A,B; the fourth starts the list over when it runs out), with the same ids, and only the packet: not the conversation and not the other votes.
4. **Count.** An off-format vote gets one resend; if it fails again, it is left out. In order:
   - fewer than 3 valid votes: `insufficient`;
   - 2 or more `X`: `missing_fact`: look up the fact in `missing` and run again, once;
   - `quick`: 3 equal votes decide. If not (2 to 2, for example), a fresh `opus` high votes under the same rules, and 3 equal votes decide;
   - `full`: 4 to 0 decides. If not, a fresh `opus` high votes under the same rules, and 4 equal votes out of 5 decide, which takes Claude and Gemini agreeing;
   - anything else is `divergence`.
5. **Result.**
   - `decision`: proceed. Show the count in one line and the minority's reason that brings verifiable evidence.
   - `divergence`: ask the owner, with each side's best argument and the top-voted option as the recommended one.
   - `insufficient`: say how many votes came back and why.
6. **Record.** One line on the scoreboard, in the format of "Verify and close" in `swarm`, method `panel-<mode>`, with the count and the hunch:

   ```sh
   printf '%s\n' '<date> | <question> | 16 | panel-quick | jury of 4 | decision B 3 to 1 | hunch A, panel B' >> ~/.claude/skills/swarm/scoreboard.md
   ```

7. After a `decision` in `full` mode, run `/devils-advocate` against the chosen option.

**Hunch review.** With 20 hunch lines on the scoreboard, count the agreement and report it to the owner. Above 90%, the proposal is that the panel run only on decisions that are expensive to undo.

**The judge is no less capable than the producer.** Every piece of work is judged by at least one model of the same level or above (Sonnet < Opus; the conductor counts as the model it runs on; Gemini does not count, because it has not been measured here). The jury already includes Opus.

## Artifact refinement

Media (image, audio, video) goes to `/curation`.

1. **Freeze** the base version, the goal and the rubric categories. If the request doesn't bring them, propose them, record them and move on.
2. **Critique.** The jury, isolated, receives the artifact, the goal and the categories (for the Geminis, with the `--json-schema` of the critique). Each juror lists problems per category, with the excerpt and the fix, and gives a score from 1 to 10 per category. The score only points to the weakest category; it is never a target or a stop.
3. **Filter.** Check each item at the source. An item goes in if 2 of the 4 pointed it out or if you verified it; the rest is recorded as discarded, with the reason.
4. **Fix** locally, keeping the structure: changing the structure to answer a critique lost 2 of 2 in the blind vote.
5. **Oracles** that are mandatory always run (tests, lint, build, cold reader when it applies). A score does not make up for a failing test.
6. **Accept** by a blind decision panel between the new version and the previous one: only the two, without saying which is the new one, with fresh jurors and no history. If it won, it becomes the base and the loop can continue. If it lost or tied, stop with the previous one.

Cap of 3 rounds. Report the items applied and discarded and each blind decision.

## Pipeline on T3 (for curation only)

`scripts/` and [free-pipeline.md](free-pipeline.md) exist because `/curation` imports them (flow 7 and the counting libraries). It runs with Claude only; the free models join with `--free yes`, when the owner asks for "panel free" by name. The text panel does not use the pipeline.
