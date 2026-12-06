#!/usr/bin/env node
// Performance harness: cold, warm and repeat loads of the app against the real API.
//
//   node scripts/perf/run.mjs [--profile desktop|phone|both] [--scenario id,id|all]
//        [--phases cold,warm,repeat] [--net none|4g|3g] [--idle-wait MIN] [--out DIR] [--list]
//
// Phases (each in a fresh browser context with an empty cache, except `repeat`):
//   cold    first load of the scenario. With --idle-wait the run sleeps first, so Render's
//           free instance falls asleep (it does after ~15 min idle): that measures the real cold start.
//   warm    the same load again in a new context: API awake, caches of the server warm, browser cache empty.
//   repeat  the same context loads the scenario again: browser cache too.
// Login: FUNGUS_PERF_EMAIL and FUNGUS_PERF_PASSWORD (a dedicated read-only account). Without them only
// the scenarios that need no login run. Read-only: it never saves, uploads or deletes.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { API, WEB, hasLogin, launch, newSession, recorder, settle, setQuery, shapeNetwork } from './lib.mjs'
import { SCENARIOS, fill } from './scenarios.mjs'

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? def : (process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] === undefined ? true : process.argv[i + 1])
}
if (arg('list', false)) {
  for (const s of SCENARIOS) console.log(`${s.id.padEnd(18)} ${s.auth ? 'login ' : 'public'}  ${s.note}`)
  process.exit(0)
}

const profiles = arg('profile', 'both') === 'both' ? ['desktop', 'phone'] : [arg('profile')]
const wanted = arg('scenario', 'all')
const phases = String(arg('phases', 'cold,warm,repeat')).split(',')
const net = arg('net', 'none')
const idleMin = Number(arg('idle-wait', 0))
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const outDir = arg('out', join(new URL('.', import.meta.url).pathname, 'results', stamp))

const chosen = SCENARIOS.filter(s => wanted === 'all' || String(wanted).split(',').includes(s.id))
const runnable = chosen.filter(s => !s.auth || hasLogin)
for (const s of chosen) if (!runnable.includes(s)) console.warn(`skip ${s.id}: needs FUNGUS_PERF_EMAIL / FUNGUS_PERF_PASSWORD`)

async function measure(page, rec, scenario) {
  rec.mark()
  const t0 = Date.now()
  const url = scenario.api ? `${API}${scenario.api}` : `${WEB}${fill(scenario.path)}`
  const nav = await page.goto(url, { waitUntil: 'commit' })
  const dcl = await page.waitForLoadState('domcontentloaded').then(() => Date.now() - t0)
  const first = await settle(page, rec)
  const loadRows = rec.rows()
  const steps = []
  for (const step of scenario.then ?? []) {
    rec.mark()
    if (step.clickLabel) await page.locator(`button[aria-label^="${step.clickLabel}"]`).nth(step.nth ?? 0).click()
    else if (step.clickText) await page.getByText(step.clickText, { exact: false }).first().click()
    else if (step.click) await page.getByRole('button', { name: step.click, exact: false }).first().click()
    else if (step.press) {
      const slider = page.locator('[role="slider"]').nth(step.slider ?? 0)
      await slider.focus()
      await page.keyboard.press(step.press)
    } else await setQuery(page, fill(step.query))
    const r = await settle(page, rec)
    steps.push({ query: step.clickLabel ? `click ${step.clickLabel}#${step.nth ?? 0}` : step.clickText ? `click ${step.clickText}` : step.click ? `click ${step.click}` : step.press ? `press ${step.press}` : fill(step.query), settleMs: r.settled ? r.settleMs : null, requests: rec.rows() })
  }
  return { status: nav?.status() ?? null, domContentLoadedMs: dcl, settleMs: first.settled ? first.settleMs : null, settled: first.settled, requests: loadRows, steps }
}

const results = []
const browser = await launch()
try {
  for (const profile of profiles) {
    for (const scenario of runnable) {
      if (scenario.desktopOnly && profile !== 'desktop') continue
      if (idleMin > 0 && phases.includes('cold')) {
        console.log(`[${profile}/${scenario.id}] idle ${idleMin} min so the API sleeps…`)
        await new Promise(r => setTimeout(r, idleMin * 60000))
      }
      // Real cold start check: time the very first request to the API, before anything else touches it.
      let firstHealthMs = null
      let startedAt = null
      let uptimeS = null
      if (phases.includes('cold')) {
        const t = Date.now()
        const res = await fetch(`${API}/health`).catch(() => null)
        firstHealthMs = Date.now() - t
        const body = await res?.json().catch(() => null)
        startedAt = body?.started_at ?? null
        uptimeS = body?.uptime_s ?? null
        console.log(`[${profile}/${scenario.id}] first /health ${firstHealthMs} ms${firstHealthMs > 10000 ? ' (real cold start)' : ' (API was awake)'}${startedAt ? ` · process started ${startedAt} (up ${uptimeS} s)` : ''}`)
      }
      let session = null
      for (const phase of phases) {
        if (phase !== 'repeat') {
          await session?.context.close()
          session = await newSession(browser, profile, { login: scenario.auth })
          await shapeNetwork(session.page, net)
        }
        const rec = recorder(session.page)
        // The initial load's rows are lost to `mark()` inside measure; keep them per call.
        const m = await measure(session.page, rec, scenario)
        const row = { profile, scenario: scenario.id, phase, net, loginMs: session.loginMs, ...(phase === 'cold' ? { firstHealthMs, startedAt, uptimeS } : {}), ...m }
        results.push(row)
        console.log(`${profile.padEnd(7)} ${scenario.id.padEnd(18)} ${phase.padEnd(6)} dcl=${m.domContentLoadedMs}ms settle=${m.settleMs ?? 'timeout'}ms${m.steps.length ? ` steps=${m.steps.map(s => s.settleMs ?? 'timeout').join('/')}` : ''}`)
      }
      await session?.context.close()
    }
  }
} finally {
  await browser.close()
}

mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, 'results.json'), JSON.stringify({ stamp, web: WEB, api: API, net, idleMin, results }, null, 2))
writeFileSync(join(outDir, 'report.md'), report(results))
console.log(`\nwritten to ${outDir}`)

function report(rows) {
  const lines = [`# Perf run ${stamp}`, '', `web ${WEB} · api ${API} · network ${net} · idle-wait ${idleMin} min`, '',
    '| Profile | Scenario | Phase | DOM ready ms | Settled ms | Steps (settled ms) |', '|---|---|---|---:|---:|---|']
  for (const r of rows) lines.push(`| ${r.profile} | ${r.scenario} | ${r.phase} | ${r.domContentLoadedMs} | ${r.settleMs ?? 'timeout'} | ${r.steps.map(s => s.settleMs ?? 'timeout').join(' / ')} |`)
  lines.push('', '## Requests (API and app files), slowest first', '')
  for (const r of rows) {
    const list = [...(r.requests ?? []), ...r.steps.flatMap(s => s.requests)].filter(q => q.what.startsWith('API'))
    if (!list.length) continue
    lines.push(`### ${r.profile} · ${r.scenario} · ${r.phase}`, '', '| Request | Status | Start | Wait | Download | KB | Enc | Cache |', '|---|---:|---:|---:|---:|---:|---|---|')
    for (const q of list.sort((a, b) => (b.waitMs ?? 0) - (a.waitMs ?? 0)).slice(0, 12))
      lines.push(`| ${q.what} | ${q.status} | ${q.startMs} | ${q.waitMs ?? ''} | ${q.downloadMs ?? ''} | ${q.transferredKB} | ${q.encoding} | ${q.fromCache ? 'browser' : ''} |`)
    lines.push('')
  }
  return lines.join('\n')
}
