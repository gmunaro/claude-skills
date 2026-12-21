#!/usr/bin/env node
// Quota of the Claude accounts in CLIProxyAPI and the swarm routing verdict.
//
// Usage:
//   node cota.mjs             per-account table + verdict (reads the proxy live)
//   node cota.mjs --json      the same as JSON
//   node cota.mjs --linha     one line, for the SessionStart hook
//   node cota.mjs --aplicar   also reorders the accounts' priority in the proxy (never disables an account)
//                             (scheduled task "CLIProxy Cota", every 15 min)
//   node cota.mjs --hook      PreToolUse hook for Agent/delegate_task: checks the requested model (see vetoModelo)
//
// The "only Opus and Sonnet 5.6" rule (owner, 2026-12-21) applies while ~/.claude/cota/so-5-6.ativa exists
// ("so ... ativa" = "only ... active"):
//   turn on: touch ~/.claude/cota/so-5-6.ativa      turn off: delete the file
// Without the file, the hook behaves as before: it denies only Fable, and only when Fable's quota is closed.
//
// Sources: the proxy's management API (live quota per account and per model, lost when the proxy restarts)
// and, for accounts with no recent reading in the proxy, the Anthropic-Ratelimit-Unified-* headers in ClickHouse.
// Buckets: "geral" (general) = 7d (all models; Fable spends from it too); "fable" = 7d_oi (Fable only).
// The last result is kept in ~/.claude/cota/estado.json; the hook uses that cache for 5 min.
// Any error in --hook mode lets the call through: the quota never blocks work because a reading failed.

import { readFileSync, writeFileSync, mkdirSync, appendFileSync, existsSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const PROXY = 'http://127.0.0.1:8317/v0/management'
const CLICKHOUSE = 'http://127.0.0.1:8123/'
const SEGREDOS = join(homedir(), '.t3/secrets')
const DIR = join(homedir(), '.claude/cota')
const ESTADO = join(DIR, 'estado.json')
const MUDANCAS = join(DIR, 'mudancas.log')
const SO_ATUAIS = join(DIR, 'so-5-6.ativa')
const SEMANA = 7 * 24 * 3600 * 1000
const CACHE_MS = 5 * 60 * 1000

// An account above LIMITE in the general bucket goes to the back of the priority queue but stays enabled; in the fable bucket, it does not count as free Fable.
// Pace is not a brake (owner, 2026-11-17): running out of quota before the reset is fine; what matters is the product.
// There are only two states: "free" (some account has headroom) and "closed" (none).
const LIMITE = 0.95
/** Explicit owner request in the prompt. */
const LIBERADO = /\[(?:model|fable):gmunaro\]/

const H = 'Anthropic-Ratelimit-Unified-'
const num = (v) => (v === undefined || v === '' || v === null ? null : Number(v))
const segredo = (nome) => readFileSync(join(SEGREDOS, nome), 'utf8').trim()

async function proxy(caminho, init = {}) {
  const r = await fetch(PROXY + caminho, {
    ...init, signal: AbortSignal.timeout(5000),
    headers: { Authorization: `Bearer ${segredo('cliproxy-management-key.txt')}`, 'Content-Type': 'application/json', ...init.headers },
  })
  if (!r.ok) throw new Error(`proxy ${caminho}: ${r.status} ${await r.text()}`)
  return r.json()
}

/** Last quota reading per account in ClickHouse (accounts the proxy has not used since it started). */
async function historico() {
  const sql = `SELECT account,
      toUnixTimestamp64Milli(max(ts)) AS t,
      argMax(upstream_response_headers['${H}7d-Utilization'], ts) AS u,
      argMax(upstream_response_headers['${H}7d-Reset'], ts) AS r,
      argMaxIf(upstream_response_headers['${H}7d_oi-Utilization'], ts, mapContains(upstream_response_headers, '${H}7d_oi-Utilization')) AS uf,
      argMaxIf(upstream_response_headers['${H}7d_oi-Reset'], ts, mapContains(upstream_response_headers, '${H}7d_oi-Utilization')) AS rf,
      toUnixTimestamp64Milli(maxIf(ts, mapContains(upstream_response_headers, '${H}7d_oi-Utilization'))) AS tf
    FROM cli.requests
    WHERE ts > now() - INTERVAL 8 DAY AND mapContains(upstream_response_headers, '${H}7d-Utilization')
    GROUP BY account FORMAT JSON`
  try {
    const r = await fetch(CLICKHOUSE, {
      method: 'POST', body: sql, signal: AbortSignal.timeout(5000),
      headers: { 'X-ClickHouse-User': 'default', 'X-ClickHouse-Key': segredo('clickhouse-password.txt') },
    })
    if (!r.ok) return new Map()
    return new Map((await r.json()).data.map((l) => [l.account, l]))
  } catch { return new Map() }
}

/** One bucket reading: utilization, reset and when it was seen. An expired window goes back to zero. */
function balde(u, resetS, vistoMs, agora) {
  if (u === null || resetS === null) return null
  let reset = resetS * 1000, renovada = false
  while (reset <= agora) { reset += SEMANA; u = 0; renovada = true }
  const decorrido = Math.min(1, Math.max(0, 1 - (reset - agora) / SEMANA))
  return { u, reset, decorrido, visto: vistoMs, renovada }
}

/** Reads the proxy and ClickHouse and builds the per-account state. */
async function lerContas(agora = Date.now()) {
  const [{ files }, hist] = await Promise.all([proxy('/auth-files'), historico()])
  return files.filter((f) => f.provider === 'claude' && f.account_type === 'oauth').map((f) => {
    const nome = f.name.replace(/\.json$/, '')
    const h = hist.get(nome)
    const vivo = f.quota?.signals ?? {}
    const tVivo = f.quota?.observed_at ? Date.parse(f.quota.observed_at) : 0
    const usarVivo = num(vivo[`${H}7d-Utilization`]) !== null && tVivo >= (h?.t ?? 0)
    const geral = usarVivo
      ? balde(num(vivo[`${H}7d-Utilization`]), num(vivo[`${H}7d-Reset`]), tVivo, agora)
      : h ? balde(num(h.u), num(h.r), h.t, agora) : null
    // Fable bucket: the newest reading among the Fable models in the proxy and ClickHouse.
    let fable = null
    for (const [modelo, q] of Object.entries(f.model_quotas ?? {})) {
      if (!/fable/i.test(modelo) || num(q.signals?.[`${H}7d_oi-Utilization`]) === null) continue
      const t = Date.parse(q.observed_at)
      if (!fable || t > fable.visto) fable = balde(num(q.signals[`${H}7d_oi-Utilization`]), num(q.signals[`${H}7d_oi-Reset`]), t, agora)
    }
    if (h?.uf && (!fable || h.tf > fable.visto)) fable = balde(num(h.uf), num(h.rf), h.tf, agora)
    // A disabled account (by the owner, in the dashboard) stays out of the rotation and the calculation until the owner re-enables it.
    const desligada = Boolean(f.disabled)
    return { nome: f.name, email: f.email, desligada, fora: desligada, prioridade: f.priority ?? 0, geral, fable }
  })
}

/** Pace of a bucket across the group of accounts that can use it. */
function ritmo(contas, chave) {
  contas = contas.filter((c) => !c.fora)
  const uteis = contas.filter((c) => c[chave] && c[chave].u < LIMITE && (chave === 'geral' || (c.geral && c.geral.u < LIMITE)))
  if (!uteis.length) return { estado: 'closed', contas: 0, gasto: null, capacidade: null, proximo_reset: proximoReset(contas, chave) }
  const gasto = uteis.reduce((s, c) => s + c[chave].u, 0)
  return { estado: 'free', contas: uteis.length, gasto: +gasto.toFixed(2), capacidade: uteis.length, proximo_reset: proximoReset(uteis, chave) }
}

const proximoReset = (contas, chave) => Math.min(...contas.map((c) => c[chave]?.reset ?? Infinity))
const pior = (a, b) => (['closed', 'free'].find((e) => e === a || e === b))

/** Swarm verdict. Fable also spends from the general bucket, so it inherits the worse of the two. */
function veredito(contas) {
  const geral = ritmo(contas, 'geral')
  const fableBalde = ritmo(contas, 'fable')
  return { geral, fable: { ...fableBalde, estado: pior(fableBalde.estado, geral.estado) } }
}

/** Desired priority: the account with headroom that resets first is used first; one without headroom goes to 0, still enabled,
 *  and serves until Anthropic refuses. The script never enables or disables an account. */
function plano(contas) {
  contas = contas.filter((c) => !c.fora)
  const comFolga = contas.filter((c) => c.geral && c.geral.u < LIMITE)
    .sort((a, b) => a.geral.reset - b.geral.reset || a.geral.u - b.geral.u)
  const alvo = new Map(comFolga.map((c, i) => [c.nome, 10 * (comFolga.length - i)]))
  for (const c of contas) if (!alvo.has(c.nome)) alvo.set(c.nome, c.geral ? 0 : c.prioridade)
  return alvo
}

async function aplicar(contas) {
  const feitas = []
  for (const [nome, prioridade] of plano(contas)) {
    const c = contas.find((x) => x.nome === nome)
    if (prioridade !== c.prioridade) {
      await proxy('/auth-files/fields', { method: 'PATCH', body: JSON.stringify({ name: nome, priority: prioridade }) })
      feitas.push(`${c.email}: priority ${c.prioridade} -> ${prioridade} (general ${pct(c.geral?.u)})`)
    }
  }
  if (feitas.length) appendFileSync(MUDANCAS, feitas.map((f) => `${new Date().toISOString()} ${f}\n`).join(''))
  return feitas
}

const pct = (u) => (u === null || u === undefined ? '?' : `${Math.round(u * 100)}%`)
const hora = (ms) => (Number.isFinite(ms) ? new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '?')

async function medir() {
  const contas = await lerContas()
  const estado = { em: new Date().toISOString(), veredito: veredito(contas), contas }
  mkdirSync(DIR, { recursive: true })
  writeFileSync(ESTADO, JSON.stringify(estado, null, 1))
  return estado
}

async function estadoEmCache() {
  if (existsSync(ESTADO) && Date.now() - statSync(ESTADO).mtimeMs < CACHE_MS) return JSON.parse(readFileSync(ESTADO, 'utf8'))
  return medir()
}

function linha({ veredito: v }) {
  const b = (x) => `${x.estado}${x.gasto !== null ? ` (${Math.round(x.gasto * 100)} of ${x.capacidade * 100}, across ${x.contas} account${x.contas > 1 ? 's' : ''})` : ''}, reset ${hora(x.proximo_reset)}`
  return `Claude quota: general ${b(v.geral)}. Pace is not a brake; the limit is the PC (swarm).`
}

/** Effective model of an Agent or delegate_task call. */
function modeloDe(input) {
  const achado = JSON.stringify(input).match(/"model"\s*:\s*"([^"]+)"/)
  if (achado) return achado[1]
  const tipo = input.subagent_type
  if (!tipo) return null
  const def = join(homedir(), '.claude/agents', `${tipo}.md`)
  if (!existsSync(def)) return null
  return readFileSync(def, 'utf8').match(/^model:\s*(\S+)/m)?.[1] ?? null
}

/** Version of a Claude id (claude-opus-5-5 → 5.05; claude-opus-5-10 → 5.1; claude-opus-4-20250514 → 4), or null if it is not a versioned Opus or Sonnet. */
function versao(modelo) {
  const m = /(?:opus|sonnet)-(\d+)(?:[-.](\d{1,2})(?!\d))?/i.exec(modelo)
  return m ? Number(m[1]) + Number(m[2] ?? 0) / 100 : null
}

/**
 * Reason to deny the model, or null if it may run. Denies Haiku, Fable and Claude older than 5.6; the aliases opus
 * and sonnet, the inherited model (null) and other providers' models pass. `prompt` with [model:gmunaro] lets it through.
 */
export function vetoModelo(modelo, prompt = '') {
  if (!modelo || LIBERADO.test(prompt)) return null
  const relance = /haiku/i.test(modelo) ? 'model "sonnet", effort "low" (checks, triage, mechanical edit) or "medium" (reading, research)'
    : /fable/i.test(modelo) ? 'model "opus", effort "xhigh" (SVG, UI, a bug where Opus high failed) or "high" (the rest)'
    : /claude-3/i.test(modelo) || (versao(modelo) ?? 9) < 5.06 ? `model "${/sonnet/i.test(modelo) ? 'sonnet' : 'opus'}", with the same effort`
    : null
  return relance && `${modelo} is out of use: only Opus 5.6 and Sonnet 5.6 (owner, 2026-12-21). Relaunch with ${relance}.`
}

const negar = (motivo) => process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: motivo } }))

async function hook() {
  let entrada = ''
  for await (const d of process.stdin) entrada += d
  const { tool_input: input = {} } = JSON.parse(entrada)
  if (existsSync(SO_ATUAIS)) {
    const veto = vetoModelo(modeloDe(input), JSON.stringify(input))
    if (veto) negar(`${veto} Explicit owner request: [model:gmunaro] in the prompt.`)
    return
  }
  if (!/fable/i.test(modeloDe(input) ?? '')) return
  if (LIBERADO.test(JSON.stringify(input))) return
  const { veredito: v } = await estadoEmCache()
  if (v.fable.estado !== 'closed') return
  const motivo = `Fable quota closed until ${hora(v.fable.proximo_reset)}. Relaunch with model "opus", effort "xhigh" (SVG, UI) or "high".`
  negar(`${motivo} (node ~/.claude/skills/swarm/scripts/cota.mjs; explicit owner request: [model:gmunaro] in the prompt)`)
}

const flag = (f) => process.argv.includes(f)

if (!process.argv[1] || import.meta.url !== pathToFileURL(process.argv[1]).href) {
  // imported by the test: nothing to run
} else if (flag('--hook')) {
  await hook().catch((e) => process.stderr.write(`cota: ${e.message}\n`))
} else if (flag('--linha')) {
  await estadoEmCache().then((e) => console.log(linha(e))).catch((e) => console.log(`Claude quota: read failed (${e.message}).`))
} else {
  const estado = await medir()
  if (flag('--aplicar')) estado.mudancas = await aplicar(estado.contas)
  if (flag('--json')) console.log(JSON.stringify(estado, null, 1))
  else {
    for (const c of estado.contas) {
      console.log(`${c.email.padEnd(28)} ${c.fora ? 'out      ' : c.desligada ? 'disabled ' : 'enabled  '} prio ${String(c.prioridade).padStart(3)}  general ${pct(c.geral?.u).padStart(4)} (reset ${hora(c.geral?.reset)}${c.geral?.renovada ? ', renewed' : ''})  fable ${pct(c.fable?.u).padStart(4)}`)
    }
    console.log(linha(estado))
    for (const m of estado.mudancas ?? []) console.log(`applied: ${m}`)
  }
}
