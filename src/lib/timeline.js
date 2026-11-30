// =====================================================
// Timeline — the window of days over the last 180 and how to move it
//
// The page loads the whole 180-day series of the point once; the timeline is a strip over all of
// it with a window (7–180 days) that is dragged, stretched or moved with the keyboard. A window
// is { a, b }: indices of its first and last day in the series, both included. Pure functions,
// no React: the component only turns pointers and keys into calls to these.
//
// What goes in the URL is { until, days }: `until` is the zone's date as YYYY-MM-DD (see zoneDate.js;
// null = «now», and it may be a future day, which the window does not reach) and `days` the length the
// window is asked for, which it is drawn short of near the start of the series.
// =====================================================
import { addDays, daysBetween } from './layerDays'
import { MAX_WINDOW, MIN_WINDOW } from './observatoryView'

export { MAX_WINDOW, MIN_WINDOW }

const LOCALES = { es: 'es-ES', ca: 'ca-ES', en: 'en-GB' }
const locale = lang => LOCALES[lang] ?? LOCALES.es
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/** Window length that fits a series of `length` days. */
export const fitLength = (n, length) => Math.max(1, Math.min(n, MAX_WINDOW, length))

/** The smallest window the series allows (7 days, or fewer if the series is shorter). */
export const minLength = length => Math.min(MIN_WINDOW, length)

/**
 * The window of the URL's { until, days } over `days` (the series). It ends on `until`, or on the series' last
 * day when `until` is null or after it (a future date). The end wins: where `days` do not fit before it, the
 * window is drawn shorter. An `until` before the series ends it on its first day.
 */
export function resolveWindow(series, until, days) {
  const length = series.length
  if (length === 0) return { a: 0, b: -1 }
  let b = length - 1
  if (until) {
    const i = series.findIndex(d => d.date >= until)
    b = i === -1 ? length - 1 : series[i].date === until ? i : Math.max(0, i - 1)
  }
  return windowEndingAt(b, fitLength(days, length))
}

/** The window of `n` days that ends on `b`, shorter where the series starts later. */
export const windowEndingAt = (b, n) => ({ a: Math.max(0, b - n + 1), b })

/**
 * The chart's marker, the zone's day, sits `offset` days from the window's end: 0 on it, negative
 * inside the window, positive after it. The days of the series are consecutive, so a day's place is
 * its distance from the first one, also past the series' end.
 */
export const dayIndex = (series, iso) => daysBetween(series[0].date, iso)

/** The day under the marker of a window, kept within the days that can be chosen ({ floor, maxDate }). */
export function markerDay(series, win, offset, { floor = null, maxDate = null } = {}) {
  const day = addDays(series[0].date, win.b + offset)
  if (floor && day < floor) return floor
  return maxDate && day > maxDate ? maxDate : day
}

/**
 * What a window the user left writes to the URL: { until, days }. `current` = the URL's { until, days } and
 * `committed` its window. The date changes only if the window's end moved, or with `toNow`; `days` only with a
 * stretched window, never because it was drawn shorter. `marker` = { offset, floor, maxDate, today }: the new
 * date is the day under the marker. With the marker on the end (offset 0, where it stands unless the user put
 * it elsewhere), moving the end to the series' last day writes `until` null, «now»; elsewhere only today does.
 */
export function commitOf(series, win, committed, current, marker = { offset: 0 }) {
  const last = series.length - 1
  const moved = () => {
    if (marker.offset === 0) return win.b >= last ? null : series[win.b].date
    const day = markerDay(series, win, marker.offset, marker)
    return day === marker.today ? null : day
  }
  const until = win.toNow ? null : win.b === committed.b ? current.until : moved()
  return { until, days: win.stretched ? win.b - win.a + 1 : current.days }
}

export const sameWindow = (x, y) => !!x && !!y && x.a === y.a && x.b === y.b

/**
 * A window after dragging by `delta` days from `start` ({ a, b }). `mode` is 'move' (both edges), 'l' (start
 * edge) or 'r' (end edge). `bounds` = { length, days, floor }: the series' length, the window length asked for
 * (a move keeps it, drawn shorter where it does not fit), the first index the end can reach and `keep`, the
 * marker's day, which the start edge does not pass when it is inside the window. A stretched window (7–180 days)
 * is marked `stretched`.
 */
export function dragWindow(start, mode, delta, { length, days, floor = 0, keep = null }) {
  const min = minLength(length), max = Math.min(MAX_WINDOW, length)
  const d = Math.round(delta)
  const first = Math.max(0, floor)
  if (mode === 'move') {
    const b = Math.max(first, Math.min(start.b + d, length - 1))
    return windowEndingAt(b, fitLength(days, length))
  }
  if (mode === 'l') {
    const b = start.b
    const reach = Math.max(0, Math.min(Math.max(start.a + d, b - max + 1), b - min + 1))
    const a = keep !== null && keep <= b ? Math.min(reach, Math.max(0, keep)) : reach
    return a === start.a ? { a, b } : { a, b, stretched: true }
  }
  const a = start.a
  const b = Math.min(Math.max(start.b + d, a + min - 1, first), a + max - 1, length - 1)
  return b === start.b ? { a, b } : { a, b, stretched: true }
}

/** The window centred on `position` (days from the start of the series, fractions allowed). */
export function centreOn(win, position, bounds) {
  const n = fitLength(bounds.days, bounds.length)
  return dragWindow(win, 'move', Math.round(position - n / 2) + n - 1 - win.b, bounds)
}

export const SHORT_STEP = 1
export const LONG_STEP = 7

/**
 * The window after a key, or null when the key does nothing. Arrows move it a week (Alt: a day);
 * Shift + arrows move its start edge (← widens, → narrows); Home goes to the oldest day that can be
 * chosen, End back to «now» (`toNow`).
 */
export function keyWindow(win, { key, shiftKey = false, altKey = false }, bounds) {
  const step = altKey ? SHORT_STEP : LONG_STEP
  if (key === 'Home') return dragWindow(win, 'move', -bounds.length, bounds)
  if (key === 'End') return { ...dragWindow(win, 'move', bounds.length, bounds), toNow: true }
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return null
  const sign = key === 'ArrowLeft' ? -1 : 1
  return dragWindow(win, shiftKey ? 'l' : 'move', sign * step, bounds)
}

// ── Overview bars ────────────────────────────────────────────────────────────

const mean = values => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : null)
const sum = values => values.reduce((s, v) => s + v, 0)

const METRICS = {
  score: { pick: d => d.v2?.score, agg: mean, lo: 0, hi: 100 },
  rain: { pick: d => d.climate?.precipitation_mm, agg: sum, lo: 0, hi: 40 },
  temp: { pick: d => d.climate?.temp_avg_c, agg: mean, lo: 0, hi: 20 },
  hum: { pick: d => d.climate?.humidity_pct, agg: mean, lo: 40, hi: 100 },
  wind: { pick: d => d.climate?.wind_kmh, agg: mean, lo: 0, hi: 25 },
}

/**
 * One bar per week of the series for the chart tab being shown: { i0, n, value, fraction }.
 * Weeks are counted from the end, so the last bar is always a full week and the first may be
 * shorter. `fraction` is 0–1 on a scale that stretches to the data (score is always 0–100).
 */
export function weeklyBars(series, tab) {
  const m = METRICS[tab] ?? METRICS.score
  const bars = []
  for (let end = series.length; end > 0; end -= 7) {
    const i0 = Math.max(0, end - 7)
    const values = series.slice(i0, end).map(m.pick).filter(v => v != null)
    bars.unshift({ i0, n: end - i0, value: values.length ? m.agg(values) : null })
  }
  const known = bars.map(b => b.value).filter(v => v != null)
  let lo = m.lo, hi = m.hi
  if (tab !== 'score' && known.length) {
    hi = Math.max(hi, ...known)
    if (tab === 'temp') lo = Math.min(lo, ...known)
  }
  return bars.map(b => ({ ...b, fraction: b.value == null ? null : Math.min(1, Math.max(0, (b.value - lo) / (hi - lo || 1))) }))
}

/** Month starts inside the series: { i, month, year, january }. */
export function monthMarks(series) {
  const out = []
  series.forEach((d, i) => {
    if (d.date.slice(8) === '01') out.push({ i, month: Number(d.date.slice(5, 7)) - 1, year: Number(d.date.slice(0, 4)), january: d.date.slice(5, 7) === '01' })
  })
  return out
}

export function monthName(month, lang, long = false) {
  return new Date(Date.UTC(2024, month, 15)).toLocaleDateString(locale(lang), { timeZone: 'UTC', month: long ? 'long' : 'short' })
}

/** «5 oct 2026» */
export function dayWithYear(iso, lang) {
  if (!ISO_DAY.test(iso ?? '')) return ''
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale(lang), { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })
}
