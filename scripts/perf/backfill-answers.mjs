#!/usr/bin/env node
// Fills the stored answers of the excellent layer, one date at a time, by asking the API for
// them: the API stores every final answer it computes, this script writes nothing itself.
//
//   FUNGUS_PERF_EMAIL=... FUNGUS_PERF_PASSWORD=... node scripts/perf/backfill-answers.mjs \
//     [--from 2025-01-01] [--to YYYY-MM-DD] [--order newest|oldest] [--stop-after-empty 7] [--dry-run]
//
// Newest first by default: those are the dates people open. Going back, it stops after
// `--stop-after-empty` dates in a row with no scored cell (before the data starts); with
// `--order oldest` it skips them instead. Stops at the first 5xx. Refuses to run between 00:00
// and 01:00 UTC, while the nightly refresh changes the data under the keys.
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
const dryRun = args.includes('--dry-run')

if (!EMAIL || !PASSWORD) {
  console.error('Set FUNGUS_PERF_EMAIL and FUNGUS_PERF_PASSWORD (never in the repo or the chat).')
  process.exit(1)
}
if (new Date().getUTCHours() === 0 && !dryRun) {
  console.error('Not between 00:00 and 01:00 UTC: the nightly refresh is running. Try later.')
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

const token = await login()
const get = (path) => fetch(`${API}${path}`, { headers: { authorization: `Bearer ${token}` } })

// Without a date the layer answers for the last day with data: that is where to end.
const first = await get('/observatory/layer/probability-excellent')
if (!first.ok) throw new Error(`could not read the layer: ${first.status}`)
const lastDate = (await first.json()).date
const to = opt('to', lastDate)

const dates = []
for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d)
if (order === 'newest') dates.reverse()
console.log(`${dates.length} dates, ${dates[0]} → ${dates.at(-1)} (${order})${dryRun ? ' [dry run]' : ''}`)
if (dryRun) process.exit(0)

let empty = 0
let done = 0
for (const date of dates) {
  const t0 = performance.now()
  const res = await get(`/observatory/layer/probability-excellent?date=${date}`)
  const ms = Math.round(performance.now() - t0)
  if (res.status >= 500) {
    console.error(`${date}  ${res.status}  ${ms} ms  → stopping, the server is struggling`)
    process.exit(2)
  }
  if (!res.ok) {
    console.log(`${date}  ${res.status}  ${ms} ms  skipped`)
    continue
  }
  const body = await res.json()
  const scored = body.cells.filter((c) => c.status === 'scored').length
  console.log(`${date}  ${res.status}  ${ms} ms  ${scored} scored cells`)
  if (scored === 0) {
    empty += 1
    if (order === 'newest' && empty >= stopAfterEmpty) {
      console.log(`${empty} dates in a row without data: the data starts after ${date}. Done.`)
      break
    }
  } else {
    empty = 0
    done += 1
  }
}
console.log(`${done} dates with data asked (the API stored the final ones).`)
