// =====================================================
// Weather card view model — the 7 days the card draws and their summary (T3 of
// `epic/observatory-zone-time`, «As built — T3» in its plan)
//
// Two sources: the series the chart already loads (days before today) and /point/forecast (the
// cell's stored forecast, up to 16 days from today). A day neither has is a gap: same place, no
// figures.
//
// The card shows seven days around a centre: today to start with. Its arrows move the centre up to 3
// days (fewer where few cards fit, see ForecastSection.jsx) without changing the zone's date. A new date
// moves the centre only if the seven days do not hold it: a tapped day never moves the row.
// Pure functions: no React, no network.
// =====================================================
import { fill, formatNumber } from './thermometer'
import { shortDay, longDay } from './calendarData'
import { addDays, daysBetween } from './layerDays'
import { isSelectable } from './zoneDate'

export const WINDOW_DAYS = 7
/** The most an arrow moves the seven days. */
export const STEP_DAYS = 3
/** Days of the window on each side of its centre. */
const HALF = 3
export const USEFUL_RAIN_MM = 10
export const HOT_C = 25
const MAX_BAR = 22

const num = v => (Number.isFinite(v) ? v : null)
const utc = iso => new Date(`${iso}T00:00:00Z`)
const dayMonth = (iso, lang) => utc(iso).toLocaleDateString({ es: 'es-ES', ca: 'ca-ES', en: 'en-GB' }[lang] ?? 'es-ES', { timeZone: 'UTC', day: 'numeric', month: 'short' })
const weekdayShort = (iso, lang) => utc(iso).toLocaleDateString({ es: 'es-ES', ca: 'ca-ES', en: 'en-GB' }[lang] ?? 'es-ES', { timeZone: 'UTC', weekday: 'short' })

/** What the sky looks like that day: rain, cloud (humid) or sun. */
export function kindOf(day) {
  if (day.rain >= 1) return 'rain'
  if (day.humidity >= 85) return 'cloud'
  return 'sun'
}

/** The tag a day earns, if any: frost beats heat beats useful rain. */
export function tagOf(day) {
  if (day.tmin < 0) return 'frost'
  if (day.tmax > HOT_C) return 'hot'
  if (day.rain >= USEFUL_RAIN_MM) return 'rain'
  return null
}

const TAG_KEY = { frost: 'obsFcTagFrost', hot: 'obsFcTagHot', rain: 'obsFcTagRain' }

/** Height in px of the rain bar for a day (a trace of rain always shows). */
export const barHeight = (mm, scale = 1.1, max = MAX_BAR) =>
  Math.round(Math.min(max, Math.max(mm > 0 ? 3 : 0, mm * scale)))

const DASH = '–'

function buildDay(iso, raw, { t, lang, today, marked, selectable }) {
  const isToday = iso === today
  // Today is forecast too: its day has not ended
  const forecast = iso >= today
  const base = {
    iso,
    marked: iso === marked,
    selectable,
    forecast,
    isToday,
    weekday: isToday ? t.obsFcToday : weekdayShort(iso, lang),
    dayMonth: dayMonth(iso, lang),
  }
  const spoken = (isToday ? t.obsFcToday : longDay(iso, lang)) + (forecast ? `, ${t.obsFcAriaForecast}` : '')
  if (!raw) {
    return {
      ...base,
      gap: true,
      tmax: null, tmin: null, rain: null, wind: null,
      kind: null, tag: null, tagLabel: null,
      maxText: DASH, minText: DASH, rainText: `${DASH} mm`, chanceText: null, windText: DASH,
      bar: 0,
      aria: fill(t.obsFcAriaNoData, { day: spoken }, lang),
    }
  }
  const day = {
    tmax: num(raw.temp_max_c),
    tmin: num(raw.temp_min_c),
    rain: num(raw.precipitation_mm) ?? 0,
    humidity: num(raw.humidity_pct),
    wind: num(raw.wind_kmh),
  }
  const tag = tagOf(day)
  const rainText = day.rain ? `${formatNumber(day.rain, lang)} mm` : '0 mm'
  // The forecast's chance of rain: only forecast days have it (null elsewhere); a 0 % is a real value
  const chance = Number.isFinite(raw.precip_prob_pct) ? Math.round(raw.precip_prob_pct) : null
  const chanceAria = chance === null ? '' : `, ${fill(t.obsFcAriaChance, { prob: chance }, lang)}`
  return {
    ...base,
    ...day,
    gap: false,
    kind: kindOf(day),
    tag,
    tagLabel: tag ? t[TAG_KEY[tag]] : null,
    maxText: day.tmax === null ? DASH : `${Math.round(day.tmax)}°`,
    minText: day.tmin === null ? DASH : `${Math.round(day.tmin)}°`,
    rainText,
    chanceText: chance === null ? null : `${chance} %`,
    windText: day.wind === null ? DASH : fill(t.obsFcWindMax, { wind: Math.round(day.wind) }, lang),
    bar: barHeight(day.rain),
    aria: fill(t.obsFcAriaDay, {
      day: spoken,
      max: day.tmax === null ? DASH : Math.round(day.tmax),
      min: day.tmin === null ? DASH : Math.round(day.tmin),
      rain: (day.rain ? rainText : t.obsFcNoRain) + chanceAria,
      wind: day.wind === null ? DASH : Math.round(day.wind),
      tag: tag ? `, ${t[TAG_KEY[tag]]}` : '',
    }, lang),
  }
}

/** The seven days around a centre. */
export function windowDays(center) {
  return Array.from({ length: WINDOW_DAYS }, (_, i) => addDays(center, i - HALF))
}

/** The centre once the zone is on `date`: the same while its seven days hold it, else the date. */
export function centerFor(center, date) {
  return Math.abs(daysBetween(center, date)) <= HALF ? center : date
}

const isoDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d?.date ?? '')

/**
 * Whether each arrow still has somewhere to go: back until the oldest day that can be chosen is in
 * view, forward until the end of the forecast is.
 */
export function arrowsFor({ center, today, floor = null, forecast = null }) {
  const days = windowDays(center)
  const ahead = (forecast ?? []).filter(d => isoDay(d) && d.date >= today).map(d => d.date).sort()
  return {
    back: floor !== null && days[0] > floor,
    forward: days[WINDOW_DAYS - 1] < (ahead.length ? ahead[ahead.length - 1] : today),
  }
}

/** date → figures: days before today from the series (under `climate`, null without data), the rest from the forecast. */
function figuresByDate(today, series, forecast) {
  const past = (series ?? []).filter(d => isoDay(d) && d.date < today && d.climate).map(d => [d.date, d.climate])
  const ahead = (forecast ?? []).filter(d => isoDay(d) && d.date >= today).map(d => [d.date, d])
  return new Map([...past, ...ahead])
}

/** One sentence about the seven days shown: their rain, their frosts and how many have no data. */
function buildSummary(days, t, lang) {
  const known = days.filter(d => !d.gap)
  if (!known.length) return t.obsFcSumNoData
  const rain = known.reduce((sum, d) => sum + d.rain, 0)
  const big = known.filter(d => d.rain >= USEFUL_RAIN_MM).map(d => shortDay(d.iso, lang))
  const frosts = known.filter(d => d.tmin !== null && d.tmin < 0).length
  const missing = days.length - known.length
  const values = {
    mm: Math.round(rain * 10) / 10,
    days: big.join(` ${t.obsFcAnd} `),
    from: days[0].dayMonth,
    to: days[days.length - 1].dayMonth,
  }
  const key = rain >= 1 ? (big.length ? 'obsFcSumRainUseful' : 'obsFcSumRain') : 'obsFcSumDry'
  const parts = [
    fill(t[key], values, lang),
    frosts ? fill(frosts > 1 ? t.obsFcSumFrosts : t.obsFcSumFrost, { n: frosts }, lang) : null,
    missing ? fill(missing > 1 ? t.obsFcSumMissingMany : t.obsFcSumMissingOne, { n: missing }, lang) : null,
  ]
  // A Catalan month may already end in a full stop («set.»)
  return parts.filter(Boolean).join(' · ').replace(/\.?$/, '.')
}

/**
 * The seven days around `center`: { days, summary }. `marked` is the day drawn as the zone's (today
 * on «now»); `series` the series' days and `forecast` those of /point/forecast.
 */
export function buildWindow({ center, today, marked = null, limits = null, series = null, forecast = null }, t, lang) {
  const figures = figuresByDate(today, series, forecast)
  const days = windowDays(center).map(iso =>
    buildDay(iso, figures.get(iso) ?? null, { t, lang, today, marked, selectable: isSelectable(iso, limits, today) }))
  return { days, summary: buildSummary(days, t, lang) }
}
