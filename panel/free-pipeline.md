# Review pipeline in T3

Operating manual for the pipeline of Claude reviews, plus the free models when the owner asks for them, dispatched by `scripts/panel-t3.mjs` as tasks visible in T3 and counted by Intelligence Index weight. The default text panel does not use this pipeline: it runs the jury of four votes described in [SKILL.md](SKILL.md). Use this manual in two cases:

- `/curation` requires it (flow 7, prompt review, in `../curation/generation.md`), or imports the counting libraries (`panel-t3.mjs`, `tally.mjs`, `weights.mjs`, `panel-table.mjs`);
- the owner asks for "panel free" by name: only then pass `--free yes` to `prepare`. Without the flag the round is Claude only, and everything below about free models, OpenCode and the pool does not apply.

`<skill>` below is `~/.claude/skills/panel`. Before touching any script, run `node --test <skill>/scripts/*.test.mjs`.

## 1. Inventory and lineup

Find the free models from the current OpenRouter catalog, with every applicable price equal to zero, and cross-check them against the proxy and the T3 catalog. Include every effort level actually advertised, and record exclusions and levels whose effect is unconfirmed. If the owner asks for free models only, don't probe Claude.

- Read `https://openrouter.ai/api/v1/models`. Save the date, IDs and prices. Check every price component that applies to the request, not just input and output. A `:free` suffix alone does not prove the price; an advertised price of zero does not prove availability.
- Cross-check with `/v1/models` on the active CLIProxyAPI. For OpenRouter, use the proxy's authenticated route and enforce a maximum price of zero when that option is supported. Keep the exact free ID and disable paid fallback.
- Query the execution tool's capabilities for the efforts of each model. Confirm the mapping all the way to the backend. A pair rejected as an invalid effort is marked `unsupported`, with the error recorded. An effort that is accepted but whose effect is not confirmed is marked `requested_unconfirmed` in the report.
- Models that do not produce a text review, aliases with no resolved identity, and unavailable endpoints are listed with the reason. Do not silently swap a classifier for a chat model.
- The list of available models is frozen before the votes. A later failure is recorded in `discarded` and stays out of the quorum denominator (rule of 2026-11-07). Discovering an unsupported effort requires a new manifest before the count is redone.

Add Claude when access is proven by a real call through the same route the participants use, whether a subscription or organization credit the owner authorized. A listed model or an existing credential doesn't prove credit. The probe uses the proxy and the T3 route, with no paid-API fallback. Do not retry several times when the response already reports missing credits. Fix a cost cap for the Claude participants before the round and measure usage in the proxy afterwards. The failure of a free model or of Claude does not authorize another paid model.

The default Claude lineup (`--claude default`) is Sonnet 5.6 at low, medium and high, and Opus 5.6 at low and medium. Opus high is out by the owner's decision (2026-11-06). Each pair's index comes from the Artificial Analysis page for that effort.

`scripts/panel-t3.mjs` expands the inventory pairs: `freeJobs(catalog, proxyIds, variants)` for the free models and `parseClaude(spec)` for the Claude lineup. `prepare` uses both and runs the Claude probe.

The free pool (eligible pairs from the OpenRouter catalog that are present in the proxy) is refreshed once a day in `~/.cache/panel/free-pool.json`, by the 06:00 scheduled task and by the first `prepare` with a snapshot older than 24 hours. The `prepare` summary carries `pool` with `entered`, `left` and `last_change`; show the owner who came in or left. `pool --force` refreshes immediately.

Each finished round goes into `~/.cache/panel/history.json`; `prepare` removes from the lineup any free model with at least 3 attempts in the last 14 days and fewer than one third valid reviews, and lists the cut in `excluded_by_history`. It comes back on its own after 14 days without an attempt; `--no-history` turns the cut off. `history` shows the table and imports old collections with `--collections`.

## 2. Free-only protection

Cost scope: the owner's explicit choice of a paid model in T3 Code applies to that conversation or role. It does not widen the panel lineup. The orchestrator's main conversation stays outside the `[PANEL_FREE_ONLY]` marker; apply the marker to the voters' OpenCode sessions. Claude joins through T3's Claude provider (`providerInstanceId: claudeAgent`), via CLIProxyAPI, with a subscription or organization credit authorized by the owner and proven by a real call on that route. It never joins through the paid OpenRouter API.

Mandatory preflight: confirm on the execution instance that the `panel-free-only.ts` plugin is loaded, that `small_model` and the effective models for `title`, `summary` and `compaction` are free, and that OpenRouter points to the proxy. Run the tests `node --test ~/.config/opencode/council-free-policy.test.mjs ~/.config/opencode/council-free-plugin.test.mjs` when you change the protection. An instance that is already running must reload the configuration before the real tests.

Prefix every voter's OpenCode task with `[PANEL_FREE_ONLY]`. The marker turns on protection for the whole session; it does not change the question or reveal the count to the voters. Do not launch a session without the marker. The protection requires a confirmed price of zero and applies `provider.max_price.prompt = 0`, `provider.max_price.completion = 0` and `provider.allow_fallbacks = false` to the final request. If the catalog is missing or a fallback is attempted, stop without sending the call. Titles, summary and compaction are protected even outside marked sessions. All participant tokens go through CLIProxyAPI; an unknown price, an invalid route or missing proof blocks the send.

The marker goes in each child's task, not in the queue message sent to the parent, to preserve the paid model the owner explicitly chose as orchestrator. The queue message only references the file and its hash. Claude reviews use `delegate_task` with `providerInstanceId: claudeAgent`, the model ID and `options.effort`; the task is the same as for the free models, without the marker.

## 3. Intelligence Index, weights and scheduled task

Refresh the official indexes at least daily and require a snapshot under 24 hours old. Before collection, run `scripts/update-indices.mjs`. With a key, the current endpoint, per the [official OpenAPI](https://artificialanalysis.ai/api/v2/openapi), is `GET https://artificialanalysis.ai/api/v2/language/models/free`, authenticated with `x-api-key`. Use all pages and the `intelligence_index_version` field from the response. The old endpoint `/api/v2/data/llms/models` returned 410 when checked on 2026-11-06.

Without a key, query `https://artificialanalysis.ai/models` and the verified official pages listed in `~/.cache/panel/public-sources.json`. `scripts/public-indices.mjs` reads the model objects already delivered in the public HTML, without running scripts or touching authenticated data. It requires a stable identity, an `intelligenceIndex` field and an explicit version. It records the page URL and hash, the evaluated configuration, and `coverage: partial_queried_pages`. Add other pages only after verifying the model's identity. The main page may show only a selection; do not claim to have downloaded the whole catalog.

The local snapshot is replaced only after collection finishes and the data is validated. A missing index is `null`, never zero. The daily update runs at 06:00 and at logon, scheduled once by `scripts/register-update.ps1`, which also runs `panel-t3.mjs pool --force`; the panel requires a cache less than 24 hours old even if the scheduled task fails. With no network, or if the site changes its format, report the block and keep the old data, marked as stale, without using it for an automatic decision. When showing the data, credit Artificial Analysis as the source.

`prepare` reads that snapshot and writes each pair's index into the plan. `indexFor` in `scripts/panel-t3.mjs` matches by the exact effort slug (Claude) or by `openrouter_api_id` when available. The free endpoint may omit that field: in that case, record the verified association between model ID and `aa_id` in `~/.cache/panel/mappings.json`, with `evaluated_config`. A key can be the model ID or the serialized pair `[model, effort]` for a specific configuration. Do not match by textual similarity. Without a single match, the index stays missing.

Use the Artificial Analysis Intelligence Index, queried at the official source for the exact identity and the evaluated configuration. Save `value`, `scale`, `version`, `source` and `queried_at`. Scores can change with the benchmark version; do not assume a fixed scale of 0 to 100. Do not mix the Intelligence Index with Elo, LiveBench, coding rankings or the agent's opinion. If only another metric exists, record it as additional information; it does not become a weight.

### Equal vote

A Claude-only round in which some pair has no published index yet: everyone weighs 1 (`type: equal`) and the quorum requires both models among the valid votes. This is the case on 2026-12-21: the last snapshot is from 2026-11-13, without the 5.6 models, and the daily collection has failed since then (`~/.cache/panel/update-status.json`). Once the collection is fixed and the 5.6 models are published, the weights by index come back. The 5.5 index does not serve for 5.6. In a round with free models the rule below applies, and a Claude without an index stays at the floor, below weaker models: warn the owner before running.

### Weights in three levels

Variety is good in a vote, and no model goes without a voice (owner request, 2026-11-06). Weight has three levels, applied by `scripts/weights.mjs`:

1. **Published.** The model's verified comparable Intelligence Index. Weight = index.
2. **Estimated.** With no published index, `scripts/estimate-indices.mjs` reads from the public Artificial Analysis pages the benchmarks it measures for the model (GPQA, HLE, SciCode, LCR, IFBench, tau2, Terminal-Bench Hard; at least 3) and calibrates the index by log-linear regression against at least 5 anchors with a published index and the same benchmarks, with r² of at least 0.5. Weight = estimate × 0.5, for the uncertainty. The result goes to `~/.cache/panel/estimated-indices.json`, with benchmarks, source, anchors, r² and date, and is renewed along with the snapshot. Leave-one-out validation on 2026-11-06 across 99 models with an index: median error factor 1.17, p90 1.56. Before estimating, check whether the model already has a published index that is just unmapped in `mappings.json`.
3. **Floor.** With no data at all, weight = half the lowest published or estimated weight of the same piece.

Don't multiply by confidence and don't divide by the number of efforts. When a model's base index stands in for several efforts, record that reuse in `evaluated_config` and state the limitation; do not claim to have measured an index per effort. Several efforts of the same model may agree because they share training; do not present that agreement as independent statistical evidence. The "distinct indexed models" criterion counts only a published index or an equal vote, so that estimates and floors don't manufacture quorum.

## 4. Packet

1. Write `input.json` with `{ question, options: [{ id: "A", text }], categories, evidence, mode }`. The evidence holds the facts and excerpts everyone will read. Run `node <skill>/scripts/panel-t3.mjs decision-packet --input input.json --out packet.txt`. It writes one rotation per option (`packet.txt`, `packet.r1.txt`, ...): the same list starting at a different option. The `prompt` field of the output is the list for `prepare`.
2. **Check.** Run `node <skill>/scripts/lint-packet.mjs --packet <file> --sections "## Options,## Evidence,## How to respond" --no-rubric` on every rotation and read the packet for contradictions: the same number, cap, deadline or fact with two values, or a cited field that doesn't exist. An evaluation packet (with `## User requirements`) uses the lint's default sections, without `--no-rubric`. If the lint fails or there is a contradiction, the packet doesn't go out: fix the input and generate again.
3. **Packet that arrived ready-made.** To close a round whose packet was not generated and checked in this session, do the same check before counting. If the packet has a defect, the whole round is invalid, because every review judged an ambiguous question. Don't count the votes; end in `BLOCKED`, name the defect, and say the packet and the round must be redone.
4. **Enough material.** The juror judges only what is in the packet. Put the evidence next to every claim that weighs (real test output, real excerpts), the owner's requirements verbatim with dates and, in a scores packet, anchors 1, 5 and 10 specific to each category. With packets of about 300 thousand characters, the Haiku 5.5 jurors failed on context in 5 of 5 rounds: send only the part being judged.

Each voter receives only the question, options, categories, evidence and response schema. It does not receive indexes, weights, quorum, the identity of the others or earlier results. The packet's JSON example includes every required score (options × categories), because weak models copy the example. The voter does not research or edit files; since some edit anyway, the plan stores each packet's content and `collect` checks the SHA-256 on every cycle: an altered packet is restored, the change is recorded in the collection's `packet_changes`, and anyone who used that packet and finished after the change (having started before the restoration) is marked `suspect`. The vote still counts, and the mark appears in the table and in `decision.json`.

Each voter's return:

```json
{
  "vote": "A",
  "confidence": "high",
  "reasons": ["Fact from the packet that supports the choice"],
  "what_would_change_my_vote": "Evidence that would reverse the choice",
  "scores": [
    {"option": "A", "category": "reliability", "score": 9, "gap": "Limitation cited in the packet"}
  ]
}
```

Include one integer score from 1 to 10 per option/category. `gap` is required; `nothing` only goes with 10. In `gap`, markers such as `null`, `none`, `n/a` or `-` count as an empty field. `X` means a fact is missing, described in `missing`. The conductor attaches the model and effort from the run; they are not trusted from the voter's text.

Image judging: the packet cites the absolute path of each image and the task says to open it with the read tool. Prepare with `prepare --image-input`, which leaves in the lineup only the free models with image input in the catalog; Claude reads images.

## 5. Dispatch and collection

```text
node <skill>/scripts/panel-t3.mjs prepare --thread CURRENT_THREAD_ID --prompt packet.txt[,packet.r1.txt,...] --output new-folder [--phase decision|vote|definition] [--claude default|none|claude-opus-5-6:low,high] [--free yes] [--use-packet] [--opencode-url auto] [--enqueue] [--no-history] [--image-input] [--label "..."]
node <skill>/scripts/panel-t3.mjs pending --plan new-folder/plan-t3.json
node <skill>/scripts/panel-t3.mjs register --plan new-folder/plan-t3.json --id CLIENT_REQUEST_ID (--task TASK_ID | --error MESSAGE | --failure NOTIFICATION_TEXT)
node <skill>/scripts/panel-t3.mjs collect --plan new-folder/plan-t3.json --options A,B --categories ... [--items items.json]
node <skill>/scripts/panel-t3.mjs cycle   (same flags as collect)
node <skill>/scripts/panel-t3.mjs close   (same flags as collect)
```

- **prepare** reads the proxy's `/v1/models` and runs a minimal Claude probe; with `--free yes`, it also reads the OpenRouter catalog, finds the local OpenCode started by T3 (or uses `--opencode-url`), checks the free-only protection and the free auxiliary models. It then matches each pair's index from the snapshot less than 24 hours old and writes `plan-t3.json`. With free models and OpenCode not running, first dispatch an OpenCode `delegate_task` so T3 starts the server. `--use-packet` keeps the packet at the given path instead of copying it. `--enqueue` sends the dispatch message to the thread with `t3 thread send`; without it, the orchestrator dispatches in the current turn. `--prompt` accepts the list of rotations, distributed round-robin in call order; the plan stores each one's path and SHA-256 in `packets`. Request IDs are stable per thread, packet, model and effort; the script refuses to overwrite an existing batch.
- **pending** returns the exact parameters of what to dispatch now: calls without a taskId, at most one per free model in flight (it reads the most recent `collection.json` to know who has finished), and the `-r1` resend for anyone marked `awaiting resend`. Free models go in waves because efforts of the same model in parallel exhaust the provider's per-minute limit; Claude goes entirely in the first wave.
- **register** writes `dispatches.json` with all attempts. On each notification, run `register` (with `--failure "<notification text>"` when the task failed, because the T3 CLI doesn't keep the error). A dispatch that fails twice (ECONNRESET, for example) is recorded with `--error` and left out.
- **collect** reads 8 tasks at a time, each read capped at 30 s and the whole call capped at 2 min; whatever does not fit stays as it was and is read on the next pass, and valid and invalid results already read are not read again. Analyze the round only when `collect` reports `ready_for_analysis`: everyone answered, expired, or the round was closed.
- **cycle** is `collect` followed by `pending`. On each notification: `register`, then `cycle`, and dispatch the next wave, until `ready_for_analysis`.
- **close** closes before the deadline. Once the reviews that matter have arrived (all the Claude ones and the wave in progress), use it instead of waiting for the free-model waves. It writes `closed.json`, collects one last time, marks those in flight as `canceled` and those waiting in the queue as `not dispatched: round closed`, and returns the taskIds in `cancel` for `task_cancel`. If it comes back with `ready_for_analysis` false (some task wasn't read within the 2 min cap), run it again: it is idempotent, and each call lists in `cancel` everything that is canceled. After that, `pending` returns nothing and `tally.mjs` runs normally.

On receiving the dispatch, check the SHA-256 of the plan and the packet, read `native_batch`, and make the `delegate_task` calls in parallel, repeating only the pending ones with the same `clientRequestId`. The task is the same for everyone and authorizes reading only the public packet. Save the taskIds and let the native notifications wake the orchestrator, without polling tasks in progress. If a call's transport fails without returning its ID, recover the identification before trying again. Do not resend a whole batch because of one participant. Don't create top-level threads to simulate participants, and don't silently fall back to direct HTTP.

Each participant's deadline is fixed: 10 minutes from the start of the task, always, with or without Claude in the lineup. For one that was never dispatched (dispatch error, model unavailable), the clock starts at the first dispatch attempt, or at plan creation. A participant that expires without returning anything becomes `timeout`. A failure recorded with `--failure` keeps its cause (`failed: 429 ...`) even after the deadline. Neither of the two enters the quorum denominator.

No way to dispatch: if there is no proxy, credential or execution tool and no review was collected, end in `BLOCKED` and list each blocker with its evidence. `insufficient` is reserved for a round that actually collected reviews.

## 6. Count and quorum

```text
node <skill>/scripts/tally.mjs --plan folder/plan-t3.json --options A,B
```

The counter reads `collection.json` from the same folder, refuses a collection that is still open, and writes `decision.json`. The indexes come from the plan frozen by `prepare`, never from the voter's text. It does not prove that the lineup is exhaustive or that a manual identity association is correct: that belongs to the inventory.

The weight of an option is the sum of the weights of the valid votes for it, using the three levels in `scripts/weights.mjs`. A model with no published index and no estimate votes at floor weight; it does not stay advisory, and it does not make the round `insufficient` by itself.

Quorum (owner rule, 2026-11-07): anyone who didn't answer, timed out, failed, was canceled or didn't follow the format is left out of the denominator. The round passes with at least two distinct models among the valid votes, with a published index or an equal vote, and with the valid weight at least two thirds of the weight of everyone who answered (valid plus off-format). No fraction of the planned participants is required. The output lists in `discarded` how many were left out and why (`off_format`, `timeout`, `failed`, `canceled`, `not_dispatched`), for the record only.

With quorum, an option with two thirds of the valid weight decides; `X` with one third becomes `missing_fact`; anything else is `divergence`, with the `top_voted` and the `best_argument` of each side. Without quorum, `insufficient`, with the `reasons`. Only `decision` has a `choice`; in the others, the `top_voted` goes in as a recommendation:

- `decision`: proceed with the `choice`. Show the count in one line and the minority's reasons that bring verifiable evidence.
- `divergence`: ask the owner, with each side's `best_argument` and the `top_voted` as the recommended option.
- `missing_fact`: look up the fact in `best_argument.X.missing` and run again, once.
- `insufficient`: say how many reviews came back and the `reasons`, and decide with the owner.

Record it on the `swarm` scoreboard as [SKILL.md](SKILL.md) describes, with the method `panel-free-<mode>`.

## 7. Agreement vote

Owner request: the panel changes the artifact only with what it itself approves. Curation uses this vote in flow 7.

1. The conductor gathers the correction points from the valid reviews into a list `items.json` (`[{ id, section, problem, fix }]`). It merges duplicates without changing the meaning and adds no opinion, authorship or count of how many jurors asked for it.
2. `panel-t3.mjs vote-packet --items items.json --artifact current.txt --out packet.txt` generates the packet: current artifact, items, and the format `{"votes":[{"id","agreement","reason"}]}`, with integer agreement from 1 to 10.
3. Dispatch with `prepare --phase vote`, the same lineup and the same concurrency and deadline rules as section 5. Collect with `collect --items items.json`.
4. `agreement --plan ... --items items.json` computes, per item, the mean weighted by the Intelligence Index over the valid votes. An item with 7 to 10 becomes `apply`; below 7, `reject`. Each vote weighs by its level (published, estimated, floor or equal), and the result reports how many votes of each level there were.
5. The vote follows the quorum in section 6. With quorum, the rule above decides.
6. Without quorum, the vote is advisory (owner request, 2026-11-06): each item comes out as `conductor_decides`, with the mean and the indication `favorable` (7 to 10) or `unfavorable`. The conductor decides item by item with those scores and records in `conductor-decision.json` the decision (`apply` or `reject`), the mean and the reason, which cites the artifact field. Following the indication is the default; going against it requires a reason with evidence. The missing quorum goes in the report and the flow does not stop at `BLOCKED` because of the vote.

An approved item still goes through the conductor's check. If the premise is false or the fix breaks an oracle, it becomes `not applicable` with the evidence. A rejected item doesn't go in, even if the conductor agrees with it. A failing mandatory test or oracle doesn't depend on a vote: it is always fixed. Record `agreement.json` in the round folder.

## 8. Table per round

Show the round table in the orchestrator's thread: generate it with `scripts/panel-table.mjs collection.json table.html` (real data, escaped text), check it in `html_preview` and show it with `html_render`. Do not start a server for the table. Saving the HTML or showing only an image doesn't replace the table in the conversation. The obligation applies even in a blocked round or one without quorum.

- One row per model/effort, with the review's state, the Intelligence Index (source, version and date), the weight with its level and the share of the valid weight. In a decision, vote and confidence; in a vote, the vote and the fraction of weight it adds to the chosen option.
- For scores, the original score followed by the number of criticisms/suggestions in that review, taken from the original list of correction points, with no deduplication across participants and no exclusion of refuted criticisms. Report separately how many were confirmed, resolved or refuted.
- For one piece, `wscore_i = rating_i × weight_i`, `weight_pct_i = weight_i / sum_valid_weights × 100` and `contribution_i = wscore_i / sum_valid_weights`. The contributions in points add up to the weighted mean. In the paired comparison, admit only valid pairs from both pieces. If there is no valid weight, the mean and the contribution are unavailable, not zero.
- A pending or errored review doesn't become a zero score or zero criticisms. An invalid review that carried a score keeps the score visible, labeled as not aggregated, and contributes nothing. Do not count a repeated attempt as another voter. A missing index uses the calibrated estimate or the floor, always labeled.
- Keep reported costs and auxiliary calls in the proxy. A static review doesn't prove tests were run.

## 9. Failures and budget

- `429`: save `Retry-After` and the quota scope, reduce the provider's concurrency and respect the interval. Do not immediately repeat in parallel. In T3, record the notification text with `register --failure`; `collect` marks the participant `awaiting resend` and `pending` returns the call with the suffix `-r1` after the `Retry-After` (or 60 s). The resend does not reopen the 10-minute deadline. If the daily quota is gone, end the attempts that hit it. No paid model is an automatic substitute.
- `model_unavailable` in `delegate_task`: T3 does not advertise the model, so it was never eligible. Record it with `register --error`; it leaves the denominator and appears in `excluded_after_freeze`, with the reason.
- `finish_reason: length` or truncated JSON: discard the vote, preserve usage/cost, and retry at most once with a larger output budget. Reserve room for reasoning and JSON. Do not complete the vote by inference. Do not lower the requested effort without recording another pair in the manifest.
- Invalid JSON without truncation: at most one new attempt with the same schema. A terminal failure becomes a missing vote, not `X`.
- A free model that fails gets at most one resend and, if it fails again or doesn't follow the format, it is left out. Limit attempts and total time before launching the batch. All attempts count in the telemetry; each model/effort pair counts at most once in the vote.
- The lineup stays frozen: whoever failed is listed in `discarded`, and the weight fraction over those who answered keeps a panel of low-weight valid votes from overriding many off-format ones. If availability changes between rounds, record the new inventory and compare only the same paired subset, preserving the total coverage.
- After the round, add up the Claude participants' cost recorded in the proxy and compare it with the cap you fixed.

## 10. Direct HTTP, only when explicitly requested

In the `mini-modelo-local` project folder, run:

```text
node --test tests/panel.test.mjs
node scripts/panel.mjs --prompt .local/panel/prompt.txt --output .local/panel/round-1 --opencode-url http://127.0.0.1:PORT
```

Find the port of the active `opencode serve` instance; do not reuse an old port without checking. The OpenCode URL is used only to get the efforts and their options. Model calls go exclusively to `http://127.0.0.1:8317/v1`, with a ceiling of zero and `allow_fallbacks: false`. The script bypasses OpenCode sessions, so it generates no titles or other auxiliary calls. The credential comes from `CLIPROXY_API_KEY` or from the private file the proxy already uses, never from the prompt.

Use a new output folder on every run. `--max-tokens` and `--timeout-ms` set the budgets, by default 16,384 tokens and 120,000 ms. The run starts all calls before waiting for results. It saves `manifest.json`, one JSON per review, and `report.json`. Check the shared prompt hash, failures, truncation, availability and costs. A `200` does not prove the JSON follows the rubric; validate the scores separately. Do not treat a failure as a score of zero.

When the backend does not enumerate a model's efforts, the script runs `default` and flags that limitation. Do not announce coverage of levels that the provider did not enumerate or reject. Respect 429 without hammering the API and preserve the other models' reviews.

## 11. Operational verification

Check in the proxy and in ClickHouse the model IDs, times, status, usage and end of the response. A `200` with `length` is not a valid review. A token count of zero on a response that has `usage` requires checking the ingester. Do not expose authorization headers or private bodies in the report. Reload OpenCode after changing the skill; a session that is already running may keep the previous version in context.
