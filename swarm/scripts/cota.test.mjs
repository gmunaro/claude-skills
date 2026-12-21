import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { vetoModelo } from './cota.mjs'

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'cota.mjs')

test('vetoModelo denies Haiku, Fable and Claude older than 5.6, and says what to relaunch', () => {
  for (const m of ['haiku', 'claude-haiku-5-5', 'fable', 'claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5-5-high',
    'claude-sonnet-5-5', 'claude-opus-5', 'claude-sonnet-4-6', 'claude-opus-4-20250514', 'claude-3-7-sonnet-20250219', 'anthropic/claude-opus-5.5']) {
    assert.match(vetoModelo(m) ?? '', /Relaunch with model "(opus|sonnet)"/, m)
  }
  assert.match(vetoModelo('claude-sonnet-5-5'), /model "sonnet"/)
  assert.match(vetoModelo('fable'), /"opus", effort "xhigh"/)
})

test('vetoModelo allows 5.6 onwards, aliases, the inherited model, other providers and the owner escape', () => {
  for (const m of [null, 'opus', 'sonnet', 'opus[1m]', 'inherit', 'claude-opus-5-6', 'claude-sonnet-5-6', 'anthropic/claude-opus-5.6',
    'claude-opus-5-10', 'claude-opus-6', 'gemini-4-neon']) assert.equal(vetoModelo(m), null, String(m))
  assert.equal(vetoModelo('fable', 'do it [model:gmunaro]'), null)
  assert.equal(vetoModelo('fable', 'do it [fable:gmunaro]'), null)
})

test('hook: the rule only applies with the so-5-6.ativa file; reads the model from the request or the agent definition', () => {
  const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'cota-'))
  const dir = path.join(casa, '.claude/cota')
  fs.mkdirSync(dir, { recursive: true })
  fs.mkdirSync(path.join(casa, '.claude/agents'))
  fs.writeFileSync(path.join(casa, '.claude/agents/old.md'), '---\nname: old\nmodel: haiku\n---\n')
  const livre = { estado: 'free', proximo_reset: Date.now() }
  fs.writeFileSync(path.join(dir, 'estado.json'), JSON.stringify({ veredito: { geral: livre, fable: livre } })) // fresh cache: no network
  const hook = (tool_input) => {
    const r = spawnSync(process.execPath, [SCRIPT, '--hook'], { input: JSON.stringify({ tool_input }), encoding: 'utf8', env: { ...process.env, HOME: casa, USERPROFILE: casa } })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(r.stderr, '')
    return r.stdout && JSON.parse(r.stdout).hookSpecificOutput.permissionDecision
  }
  const fable = { subagent_type: 'general-purpose', model: 'fable', prompt: 'x' }
  assert.equal(hook(fable), '', 'off: old behavior, free Fable passes')
  fs.writeFileSync(path.join(dir, 'so-5-6.ativa'), '')
  assert.equal(hook(fable), 'deny')
  assert.equal(hook({ target: { providerInstanceId: 'claudeAgent', model: 'claude-opus-5-5' }, task: 'x' }), 'deny')
  assert.equal(hook({ subagent_type: 'old', prompt: 'x' }), 'deny')
  assert.equal(hook({ subagent_type: 'old', model: 'sonnet', prompt: 'x' }), '')
  assert.equal(hook({ ...fable, prompt: 'x [model:gmunaro]' }), '')
  assert.equal(hook({ ...fable, model: 'opus', prompt: 'quote "model": "fable" in the text' }), '')
  fs.rmSync(casa, { recursive: true, force: true })
})
