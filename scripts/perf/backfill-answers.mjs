#!/usr/bin/env node
// Fills the stored answers of the excellent layer, one date at a time, by asking the API for
// them: the API stores every final answer it computes, this script writes nothing itself.
//
//   FUNGUS_PERF_EMAIL=... FUNGUS_PERF_PASSWORD=... node scripts/perf/backfill-answers.mjs \
//     [--from 2025-01-01] [--to YYYY-MM-DD] [--order newest|oldest] [--stop-after-empty 7] [--pause 5] [--dry-run]
//     [--popular [--only esp-001,esp-035]]   # instead: the species of backend/app/data/precomputed_species.json,
//                            # only the dates of each one's months (its strong season)
//
// Newest first by default: those are the dates people open. Going back, it stops after
// `--stop-after-empty` dates in a row with no scored cell (before the data starts); with
// `--order oldest` it skips them instead. Logs in again on a 401 (the token lasts about an hour). Stops at the first 5xx. Refuses to run between 00:00
// and 02:00 UTC, while the nightly jobs (ingest 00:05, weather 00:30, cells 01:10, retries up to
// ~03:05 when Open-Meteo's limit stops them) change the data under the keys. `--pause S` waits
// S seconds after every date the server had to compute (> 2 s), so the 0.1 CPU instance can
// answer its health check between two scorings (the 2026-12-07 502 restarted it).
import { readFileSync } from 'node:fs'

const API = process.env.FUNGUS_PERF_API ?? 'https://fungus-api.onrender.com/api/v1'
const { FUNGUS_PERF_EMAIL: EMAIL, FUNGUS_PERF_PASSWORD: PASSWORD } = process.env

const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : fallback
}
const isoDay = (d) => d.toISOString().slice(0, 10)
const addDays = (iso, n) => isoDay(new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000))

const from = opt('from', '2025-01-01')
const order = opt('order', 'newest')
const stopAfterEmpty = Number(opt('stop-after-empty', 7))
const pauseMs = Number(opt('pause', 0)) * 1000
const dryRun = args.includes('--dry-run')
const popular = args.includes('--popular')
const only = opt('only', '')?.split(',').filter(Boolean) ?? []

if (!EMAIL || !PASSWORD) {
  console.error('Set FUNGUS_PERF_EMAIL and FUNGUS_PERF_PASSWORD (never in the repo or the chat).')
  process.exit(1)
}
if (new Date().getUTCHours() < 2 && !dryRun) {
  console.error('Not between 00:00 and 02:00 UTC: the nightly refresh is running. Try later.')
  process.exit(1)
}

async function login() {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  })
  if (!res.ok) throw new Error(`login failed: ${res.status}`)
  return (await res.json()).access_token
}

let token = await login()
const request = (path) => fetch(`${API}${path}`, { headers: { authorization: `Bearer ${token}` } })
// The token lasts about an hour and a species run takes longer: on a 401 log in again, once.
const get = async (path) => {
  const res = await request(path)
  if (res.status !== 401) return res
  token = await login()
  return request(path)
}

// Without a date the layer answers for the last day with data: that is where to end.
const first = await get('/observatory/layer/probability-excellent')
if (!first.ok) throw new Error(`could not read the layer: ${first.status}`)
const lastDate = (await first.json()).date
const to = opt('to', lastDate)

const dates = []
for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d)
if (order === 'newest') dates.reverse()

// What to ask: the excellent set on every date, or each listed species on the dates of its months
const jobs = []
if (popular) {
  const list = JSON.parse(readFileSync(
    new URL('../../backend/app/data/precomputed_species.json', import.meta.url), 'utf8'))
  for (const [id, { name, months }] of Object.entries(list)) {
    if (only.length && !only.includes(id)) continue
    for (const date of dates) {
      if (months.includes(Number(date.slice(5, 7)))) {
        jobs.push({ date, label: `${id} ${name}`, path: `/observatory/layer/probability?species=${id}&date=${date}` })
      }
    }
  }
} else {
  for (const date of dates) {
    jobs.push({ date, label: 'excellent', path: `/observatory/layer/probability-excellent?date=${date}` })
  }
}
console.log(`${jobs.length} requests, ${dates[0]} → ${dates.at(-1)} (${order})${popular ? ' [popular species]' : ''}${dryRun ? ' [dry run]' : ''}`)
if (dryRun) process.exit(0)

let empty = 0
let done = 0
for (const { date, label, path } of jobs) {
  const t0 = performance.now()
  const res = await get(path)
  const ms = Math.round(performance.now() - t0)
  if (res.status >= 500) {
    console.error(`${date}  ${label}  ${res.status}  ${ms} ms  → stopping, the server is struggling`)
    process.exit(2)
  }
  if (!res.ok) {
    console.log(`${date}  ${label}  ${res.status}  ${ms} ms  skipped`)
    continue
  }
  const body = await res.json()
  const scored = body.cells.filter((c) => c.status === 'scored').length
  console.log(`${date}  ${label}  ${res.status}  ${ms} ms  ${scored} scored cells`)
  if (pauseMs > 0 && ms > 2000) await new Promise((r) => setTimeout(r, pauseMs))
  if (scored === 0) {
    empty += 1
    if (!popular && order === 'newest' && empty >= stopAfterEmpty) {
      console.log(`${empty} dates in a row without data: the data starts after ${date}. Done.`)
      break
    }
  } else {
    empty = 0
    done += 1
  }
}
console.log(`${done} requests with data (the API stored the final ones).`)
