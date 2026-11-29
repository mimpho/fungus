// =====================================================
// Calendar view model — what the monthly calendar draws (T4 of `epic/observatory-zone-time`;
// PRD, «Calendar»)
//
// Two sources: the chart's series for the days up to the last one with data (the score of what
// happened, with the stored data) and /point/calendar for the days after it, each with where its
// score comes from (`basis`: forecast | estimate). A month is a grid of 6 weeks, Monday first; the
// days of the neighbouring months are in it too. The summary sentence and the day's detail are
// written here from i18n keys. Pure functions: no React, no network.
// =====================================================
import { SCORE_BANDS, getScoreBand } from './scoreBands'
import { fill } from './thermometer'
import { isSelectable } from './zoneDate'

const LOCALES = { es: 'es-ES', ca: 'ca-ES', en: 'en-GB' }
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/
const DAY_MS = 86400000
// A Monday, to name the weekdays without depending on today's date
const MONDAY = Date.UTC(2024, 0, 1)

/** A score from which a day counts as good («Bueno» and above). */
export const GOOD_SCORE = 55
export const GRID_DAYS = 42

const locale = lang => LOCALES[lang] ?? LOCALES.es
const utc = iso => new Date(`${iso}T00:00:00Z`)
const toIso = d => d.toISOString().slice(0, 10)
const addDays = (iso, n) => toIso(new Date(utc(iso).getTime() + n * DAY_MS))
/** 0 = Monday … 6 = Sunday. */
const weekday = iso => (utc(iso).getUTCDay() + 6) % 7

function format(iso, lang, options) {
  if (!ISO_DAY.test(iso ?? '')) return ''
  return utc(iso).toLocaleDateString(locale(lang), { timeZone: 'UTC', ...options })
}

/** «sáb, 24 oct» */
export const shortDay = (iso, lang) => format(iso, lang, { weekday: 'short', day: 'numeric', month: 'short' })
/** «sábado, 24 de octubre» */
export const longDay = (iso, lang) => format(iso, lang, { weekday: 'long', day: 'numeric', month: 'long' })
const dayMonth = (iso, lang) => format(iso, lang, { day: 'numeric', month: 'short' })

/** Short weekday names, Monday first. */
export function weekdayLabels(lang) {
  return Array.from({ length: 7 }, (_, i) =>
    new Date(MONDAY + i * DAY_MS).toLocaleDateString(locale(lang), { timeZone: 'UTC', weekday: 'short' }))
}

// ── Months («YYYY-MM») ──────────────────────────────────────────────────────

export const monthOf = iso => iso.slice(0, 7)

export function addMonths(month, n) {
  const [y, m] = month.split('-').map(Number)
  return toIso(new Date(Date.UTC(y, m - 1 + n, 1))).slice(0, 7)
}

/** «noviembre 2026» */
export function monthTitle(month, lang) {
  const name = format(`${month}-01`, lang, { month: 'long' })
  return `${name} ${month.slice(0, 4)}`
}

/** The 42 days of a month's grid: from the Monday on or before its 1st. */
export function monthDays(month) {
  const first = `${month}-01`
  const start = addDays(first, -weekday(first))
  return Array.from({ length: GRID_DAYS }, (_, i) => addDays(start, i))
}

// ── Scores ──────────────────────────────────────────────────────────────────

/**
 * date → { score, basis }. Up to the last day with data (`lastDate`), the series' scores ('real');
 * after it, the calendar answer's days ahead ('forecast' | 'estimate').
 */
export function scoresByDate(series, calendar, lastDate) {
  const past = (series ?? [])
    .filter(d => ISO_DAY.test(d?.date ?? '') && d.date <= lastDate && Number.isFinite(d.v2?.score))
    .map(d => [d.date, { score: d.v2.score, basis: 'real' }])
  const ahead = (calendar ?? [])
    .filter(d => ISO_DAY.test(d?.date ?? '') && d.date > lastDate && d.basis !== 'real' && Number.isFinite(d.score))
    .map(d => [d.date, { score: d.score, basis: d.basis }])
  return new Map([...past, ...ahead])
}

/** The first and last months with a score, between which the pager moves; null without scores. */
export function monthRange(scores) {
  const days = [...scores.keys()].sort()
  return days.length ? { first: monthOf(days[0]), last: monthOf(days[days.length - 1]) } : null
}

/** Opacity (%) of a band colour for a score: faint when low, strong when high. */
export const fillPercent = score => Math.round((0.18 + 0.72 * Math.min(1, Math.max(0, score) / 85)) * 100)

const BASIS_ARIA = { real: 'obsCalBasisReal', forecast: 'obsCalBasisForecast', estimate: 'obsCalBasisEstimate' }
const BASIS_BEST = { real: 'obsCalBestReal', forecast: 'obsCalBestForecast', estimate: 'obsCalBestEstimate' }

function buildCell(iso, { month, today, chosen, scores, t, lang }) {
  const entry = scores.get(iso)
  const score = entry?.score ?? null
  const band = score === null ? null : getScoreBand(score)
  const isToday = iso === today
  const parts = [longDay(iso, lang)]
  if (isToday) parts.push(t.obsCalLegendToday)
  parts.push(score === null ? t.obsCalNoData : `${score} · ${t[band.obsKey]} (${t[BASIS_ARIA[entry.basis]]})`)
  return {
    iso,
    dayNumber: utc(iso).getUTCDate(),
    outside: monthOf(iso) !== month,
    score,
    basis: entry?.basis ?? null,
    bandKey: band?.key ?? null,
    fill: score === null ? null : fillPercent(score),
    isToday,
    chosen: iso === chosen,
    aria: parts.join(', '),
  }
}

/** The earliest of the days with the highest score, among [iso, { score, basis }] pairs in date order. */
function bestOf(entries) {
  return entries.reduce((best, e) => (!best || e[1].score > best[1].score ? e : best), null)
}

/**
 * The sentence over a month. The current month speaks of today and the five weeks ahead (even in the
 * next month); a past or a future one of its own days, and says when it only has part of them.
 */
export function monthSummary(month, today, scores, t, lang) {
  const current = month === monthOf(today)
  const all = [...scores.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))
  const entries = current ? all.filter(([iso]) => iso >= today) : all.filter(([iso]) => monthOf(iso) === month)
  const best = bestOf(entries)
  if (!best) return t.obsCalNoScores
  const good = entries.filter(([, e]) => e.score >= GOOD_SCORE).length
  const kind = current ? '' : month < monthOf(today) ? 'Past' : 'Future'
  const count = good === 0 ? 'None' : good === 1 ? 'One' : 'Many'
  const sentence = fill(t[`obsCal${kind}Summary${count}`], {
    fecha: shortDay(best[0], lang),
    score: best[1].score,
    basis: t[BASIS_BEST[best[1].basis]] ?? '',
    n: good,
    umbral: GOOD_SCORE,
    semanas: Math.round(entries.length / 7),
  }, lang)
  const length = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate()
  if (current || entries.length >= length) return sentence
  const part = fill(t.obsCalSummaryPartial, { from: dayMonth(entries[0][0], lang), to: dayMonth(entries[entries.length - 1][0], lang) }, lang)
  // A Catalan month may already end in a full stop («gen.»)
  return `${sentence} ${part}`.replace(/\.\.$/, '.')
}

/** A month: its 42 cells, its summary and its name. `chosen` is the day drawn as the zone's. */
export function buildMonth({ month, today, chosen, scores }, t, lang) {
  return {
    month,
    title: monthTitle(month, lang),
    cells: monthDays(month).map(iso => buildCell(iso, { month, today, chosen, scores, t, lang })),
    summary: monthSummary(month, today, scores, t, lang),
  }
}

/**
 * The line under the grid for one day: { score, bandKey, title, note }. The note says what the score
 * comes from and, for a day that cannot be chosen, from or to which day one can.
 */
export function dayDetail(iso, { today, scores, limits }, t, lang) {
  const entry = scores.get(iso)
  const day = shortDay(iso, lang)
  if (!entry) return { score: null, bandKey: null, title: day, note: t.obsCalNoData }
  const band = getScoreBand(entry.score)
  const notes = [t[BASIS_ARIA[entry.basis]]]
  if (limits && !isSelectable(iso, limits, today)) {
    notes.push(iso > today
      ? fill(t.obsCalPickUntil, { date: dayMonth(limits.maxDate > today ? limits.maxDate : today, lang) }, lang)
      : fill(t.obsCalPickFrom, { date: dayMonth(limits.floor, lang) }, lang))
  }
  const note = notes.join(' · ')
  return { score: entry.score, bandKey: band.key, title: `${day} · ${t[band.obsKey]}`, note: note.charAt(0).toUpperCase() + note.slice(1) }
}

/** The legend's score bands, worst first. */
export const bandLegend = t => [...SCORE_BANDS].reverse().map(b => ({ key: b.key, label: t[b.obsKey] }))
