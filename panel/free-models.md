# Panel free

Complement to [pipeline.md](pipeline.md) for rounds with free models from OpenCode. It only runs when the owner asks for "panel free" by name.

## 1. Inventory and lineup

Find the free models from the current OpenRouter catalog, with every applicable price equal to zero, and cross-check them against the proxy and the T3 catalog. Include every effort level actually advertised, and record exclusions and levels whose effect is unconfirmed. If the owner asks for free models only, don't probe Claude.

- Read `https://openrouter.ai/api/v1/models`. Save the date, IDs and prices. Check every price component that applies to the request, not just input and output. A `:free` suffix alone does not prove the price; an advertised price of zero does not prove availability.
- Cross-check with `/v1/models` on the active CLIProxyAPI. For OpenRouter, use the proxy's authenticated route and enforce a maximum price of zero when that option is supported. Keep the exact free ID and disable paid fallback.
- Query the execution tool's capabilities for the efforts of each model. Confirm the mapping all the way to the backend. A pair rejected as an invalid effort is marked `unsupported`, with the error recorded. An effort that is accepted but whose effect is not confirmed is marked `requested_unconfirmed` in the report.
- Models that do not produce a text review, aliases with no resolved identity, and unavailable endpoints are listed with the reason. Do not silently swap a classifier for a chat model.
- The list of available models is frozen before the votes. A later failure is recorded in `discarded` and stays out of the quorum denominator (rule of 2026-11-07). Discovering an unsupported effort requires a new manifest before the count is redone.

`scripts/panel-t3.mjs` expands the inventory pairs: `freeJobs(catalog, proxyIds, variants)` for the free models and `parseClaude(spec)` for the Claude lineup. `prepare` uses both and runs the Claude probe.

The free pool (eligible pairs from the OpenRouter catalog that are present in the proxy) is refreshed once a day in `~/.cache/panel/free-pool.json`, by the 06:00 scheduled task and by the first `prepare` with a snapshot older than 24 hours. The `prepare` summary carries `pool` with `entered`, `left` and `last_change`; show the owner who came in or left. `pool --force` refreshes immediately.

Each finished round goes into `~/.cache/panel/history.json`; `prepare` removes from the lineup any free model with at least 3 attempts in the last 14 days and fewer than one third valid reviews, and lists the cut in `excluded_by_history`. It comes back on its own after 14 days without an attempt; `--no-history` turns the cut off. `history` shows the table and imports old collections with `--collections`.

## 2. Free-only protection

Cost scope: the owner's explicit choice of a paid model in T3 Code applies to that conversation or role. It does not widen the panel lineup. The orchestrator's main conversation stays outside the `[PANEL_FREE_ONLY]` marker; apply the marker to the voters' OpenCode sessions. Claude joins through T3's Claude provider (`providerInstanceId: claudeAgent`), via CLIProxyAPI, with a subscription or organization credit authorized by the owner and proven by a real call on that route. It never joins through the paid OpenRouter API.

Mandatory preflight: confirm on the execution instance that the `panel-free-only.ts` plugin is loaded, that `small_model` and the effective models for `title`, `summary` and `compaction` are free, and that OpenRouter points to the proxy. Run the tests `node --test ~/.config/opencode/council-free-policy.test.mjs ~/.config/opencode/council-free-plugin.test.mjs` when you change the protection. An instance that is already running must reload the configuration before the real tests.

Prefix every voter's OpenCode task with `[PANEL_FREE_ONLY]`. The marker turns on protection for the whole session; it does not change the question or reveal the count to the voters. Do not launch a session without the marker. The protection requires a confirmed price of zero and applies `provider.max_price.prompt = 0`, `provider.max_price.completion = 0` and `provider.allow_fallbacks = false` to the final request. If the catalog is missing or a fallback is attempted, stop without sending the call. Titles, summary and compaction are protected even outside marked sessions. All participant tokens go through CLIProxyAPI; an unknown price, an invalid route or missing proof blocks the send.

The marker goes in each child's task, not in the queue message sent to the parent, to preserve the paid model the owner explicitly chose as orchestrator. The queue message only references the file and its hash. Claude reviews use `delegate_task` with `providerInstanceId: claudeAgent`, the model ID and `options.effort`; the task is the same as for the free models, without the marker.

## 3. Collecting the Intelligence Index

Refresh the official indexes at least daily and require a snapshot under 24 hours old. Before collection, run `scripts/update-indices.mjs`. With a key, the current endpoint, per the [official OpenAPI](https://artificialanalysis.ai/api/v2/openapi), is `GET https://artificialanalysis.ai/api/v2/language/models/free`, authenticated with `x-api-key`. Use all pages and the `intelligence_index_version` field from the response. The old endpoint `/api/v2/data/llms/models` returned 410 when checked on 2026-11-06.

Without a key, query `https://artificialanalysis.ai/models` and the verified official pages listed in `~/.cache/panel/public-sources.json`. `scripts/public-indices.mjs` reads the model objects already delivered in the public HTML, without running scripts or touching authenticated data. It requires a stable identity, an `intelligenceIndex` field and an explicit version. It records the page URL and hash, the evaluated configuration, and `coverage: partial_queried_pages`. Add other pages only after verifying the model's identity. The main page may show only a selection; do not claim to have downloaded the whole catalog.

The local snapshot is replaced only after collection finishes and the data is validated. A missing index is `null`, never zero. The daily update runs at 06:00 and at logon, scheduled once by `scripts/register-update.ps1`, which also runs `panel-t3.mjs pool --force`; the panel requires a cache less than 24 hours old even if the scheduled task fails. With no network, or if the site changes its format, report the block and keep the old data, marked as stale, without using it for an automatic decision. When showing the data, credit Artificial Analysis as the source.

`prepare` reads that snapshot and writes each pair's index into the plan. `indexFor` in `scripts/panel-t3.mjs` matches by the exact effort slug (Claude) or by `openrouter_api_id` when available. The free endpoint may omit that field: in that case, record the verified association between model ID and `aa_id` in `~/.cache/panel/mappings.json`, with `evaluated_config`. A key can be the model ID or the serialized pair `[model, effort]` for a specific configuration. Do not match by textual similarity. Without a single match, the index stays missing.

Use the Artificial Analysis Intelligence Index, queried at the official source for the exact identity and the evaluated configuration. Save `value`, `scale`, `version`, `source` and `queried_at`. Scores can change with the benchmark version; do not assume a fixed scale of 0 to 100. Do not mix the Intelligence Index with Elo, LiveBench, coding rankings or the agent's opinion. If only another metric exists, record it as additional information; it does not become a weight.

## 4. Check in the proxy

Check in the proxy and in ClickHouse the model IDs, times, status, usage and end of the response. A `200` with `length` is not a valid review. A token count of zero on a response that has `usage` requires checking the ingester. Do not expose authorization headers or private bodies in the report.
