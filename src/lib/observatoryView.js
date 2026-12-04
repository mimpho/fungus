// =====================================================
// Observatory view state in the URL (pure, no React)
//
//   /observatorio?lat=41.7679&lon=2.3978
//
// Parameters are in Spanish like the rest of the app and shareable across languages.
// Anything invalid (not a number, outside Catalonia, only one of the two) falls back to the
// default view (no observed point): the page never breaks on a bad link, and the URL is
// rewritten (history replaced) to what the page shows.
// The observed zone adds two more: `hasta` (its date, YYYY-MM-DD, which may be up to a week ahead; missing =
// «now», the last day with data, and today is read as missing: see zoneDate.js) and `dias` (the chart's
// window length, 7–180; missing = 20).
// The Meteo tab adds what the map is showing, only while Meteo is on: `capa` (the data layer, e.g.
// `condiciones`) and `dia` (the
// reference day, YYYY-MM-DD; missing = the last day with data) and, with Lluvia, `acum` (the accumulated
// window: 24h, 14d or 21d; missing = 7d). `dia` is clamped to the day selector's range
// (from `firstBarDay` to today + 7) and means nothing without `capa`. `seta` (species id) belongs to the whole map, not to Meteo:
// it stays with Meteo off, and a link with only `seta` does not turn Meteo on. Whether it exists in the
// catalogue is checked by the page once the catalogue has loaded.
// The corner's dialog adds `rincon` (the saved corner's id: the dialog is open on it) and `editar` (=1, the dialog is the
// form); `editar` means nothing without `rincon`. Whether the corner exists and is the user's is checked by the page
// once the corners have loaded (the server decides, not the link).
// =====================================================
import { isInCatalonia } from './catalonia'
import { addDays, firstBarDay, todayIso } from './layerDays'
import { DEFAULT_RAIN_PRESET, RAIN_PRESETS, layerFromParam, paramOfLayer, DEFAULT_TEMPERATURE_VALUE, TEMPERATURE_VALUES, DEFAULT_WIND_VALUE } from './meteoLayers'

export const MIN_WINDOW = 7
export const MAX_WINDOW = 180
export const DEFAULT_WINDOW = 20

const NUMBER = /^-?\d+(\.\d+)?$/
const round5 = v => Math.round(v * 1e5) / 1e5  // ~1 m: enough, and keeps the URL short

function toNumber(raw) {
  return typeof raw === 'string' && NUMBER.test(raw.trim()) ? Number(raw) : null
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/
const INTEGER = /^\d{1,3}$/

function toUntil(raw) {
  if (typeof raw !== 'string' || !ISO_DAY.test(raw)) return null
  const d = new Date(`${raw}T00:00:00Z`)
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== raw ? null : raw
}

function toDays(raw) {
  if (typeof raw !== 'string' || !INTEGER.test(raw)) return null
  const n = Number(raw)
  return n >= MIN_WINDOW && n <= MAX_WINDOW ? n : null
}

export const MAX_DAYS_AHEAD = 7
const SPECIES_ID = /^[a-z0-9][a-z0-9-]{0,39}$/i

/** A `dia` inside the day selector's range (outside, the nearest end); null when it is not a day. */
export function clampDay(raw, today = todayIso()) {
  const day = toUntil(raw)
  if (!day) return null
  const first = firstBarDay(today)
  const last = addDays(today, MAX_DAYS_AHEAD)
  return day < first ? first : day > last ? last : day
}

const rainPreset = raw => (RAIN_PRESETS.some(p => p.id === raw) ? raw : DEFAULT_RAIN_PRESET)
const temperatureValue = raw => (TEMPERATURE_VALUES.some(v => v.id === raw) ? raw : DEFAULT_TEMPERATURE_VALUE)

// The wind's value is named in Spanish in the URL, like the layers; the default (the mean) is left out
const windValue = raw => (raw === 'racha' ? 'gust' : DEFAULT_WIND_VALUE)
const windText = value => (value === 'gust' ? 'racha' : null)

/** The parameter each layer adds to `capa` and `dia`, if any, with how it is read and its default (left out). */
const LAYER_PARAM = {
  rain: { name: 'acum', key: 'preset', read: rainPreset, fallback: DEFAULT_RAIN_PRESET },
  temperature: { name: 'temp', key: 'value', read: temperatureValue, fallback: DEFAULT_TEMPERATURE_VALUE },
  wind: { name: 'viento', key: 'windValue', read: windValue, write: windText, fallback: DEFAULT_WIND_VALUE },
}

/**
 * The Meteo state in the URL: { layer, day } (with Lluvia, also `preset`; with Temp., also `value`; with Viento, also `windValue`) or null when there is no valid `capa` (Meteo is then
 * whatever this browser stored). `layer` is a meteoLayers id. The species is not Meteo's: see parseSpecies.
 */
export function parseMeteo(params, today = todayIso()) {
  const layer = layerFromParam(params.get('capa'))
  if (!layer) return null
  const meteo = { layer, day: clampDay(params.get('dia'), today) }
  const own = LAYER_PARAM[layer]
  return own ? { ...meteo, [own.key]: own.read(params.get(own.name)) } : meteo
}

/** The map's active species in the URL (`seta`, a species id), or null. It does not depend on Meteo. */
export function parseSpecies(params) {
  const seta = params.get('seta')
  return typeof seta === 'string' && SPECIES_ID.test(seta) ? seta : null
}

/** New params with the active species set, or removed with null; every other parameter is kept. */
export function withSpecies(params, id) {
  const next = new URLSearchParams(params)
  if (id) next.set('seta', id)
  else next.delete('seta')
  return next
}

const CORNER_ID = /^[1-9]\d{0,9}$/

/** The corner's dialog in the URL: { id, edit } (`rincon`, and `editar=1`), or null without a valid `rincon`. */
export function parseCorner(params) {
  const id = params.get('rincon')
  if (typeof id !== 'string' || !CORNER_ID.test(id)) return null
  return { id: Number(id), edit: params.get('editar') === '1' }
}

/** New params with the corner's dialog set ({ id, edit }), or removed with null; every other parameter is kept. */
export function withCorner(params, corner) {
  const next = new URLSearchParams(params)
  if (corner) {
    next.set('rincon', String(corner.id))
    if (corner.edit) next.set('editar', '1')
    else next.delete('editar')
  } else {
    next.delete('rincon')
    next.delete('editar')
  }
  return next
}

/**
 * New params with the Meteo state set, or removed with null (Meteo off, or a layer that cannot be
 * linked to); every other parameter is kept.
 */
export function withMeteo(params, meteo) {
  const next = new URLSearchParams(params)
  const capa = meteo ? paramOfLayer(meteo.layer) : null
  if (capa) {
    next.set('capa', capa)
    if (meteo.day) next.set('dia', meteo.day)
    else next.delete('dia')
  } else {
    next.delete('capa')
    next.delete('dia')
  }
  for (const [layer, own] of Object.entries(LAYER_PARAM)) {
    // `write` turns the page's value into the URL's, for those that differ
    const text = capa && meteo.layer === layer ? (own.write ? own.write(meteo[own.key]) : meteo[own.key]) : null
    if (text && own.read(text) !== own.fallback) next.set(own.name, text)
    else next.delete(own.name)
  }
  return next
}

/**
 * View state from the URL: { point: { lat, lon } | null, until: 'YYYY-MM-DD' | null, days }.
 * `until` null means the last day with data; `days` is the window length (default 20).
 */
export function parseView(params, today = todayIso()) {
  const lat = toNumber(params.get('lat'))
  const lon = toNumber(params.get('lon'))
  const point = lat !== null && lon !== null && isInCatalonia(lat, lon)
    ? { lat: round5(lat), lon: round5(lon) }
    : null
  // Today is not a day of the zone's: it is «now», which is no `hasta` (zoneDate.js)
  const until = toUntil(params.get('hasta'))
  return { point, until: until === today ? null : until, days: toDays(params.get('dias')) ?? DEFAULT_WINDOW }
}

/**
 * New params with the point set (or removed with null); every other parameter is kept. Without a
 * point the window means nothing, so it goes too.
 */
export function withPoint(params, point) {
  const next = new URLSearchParams(params)
  if (point) {
    next.set('lat', String(round5(point.lat)))
    next.set('lon', String(round5(point.lon)))
  } else {
    next.delete('lat')
    next.delete('lon')
    next.delete('hasta')
    next.delete('dias')
  }
  return next
}

/** New params with the window set; the defaults (last day, 20 days) are left out of the URL. */
export function withWindow(params, { until, days }) {
  const next = new URLSearchParams(params)
  if (until) next.set('hasta', until)
  else next.delete('hasta')
  if (days && days !== DEFAULT_WINDOW) next.set('dias', String(days))
  else next.delete('dias')
  return next
}

export function samePoint(a, b) {
  return !!a && !!b && round5(a.lat) === round5(b.lat) && round5(a.lon) === round5(b.lon)
}

/** «41.7679, 2.3978» */
export function formatCoords(point) {
  return `${round5(point.lat)}, ${round5(point.lon)}`
}

/**
 * The URL's canonical form, or null when it already is. A link with a broken point loses it (and
 * the window with it), duplicated lat/lon collapse to the valid one, coordinates are rounded and
 * a broken or default window is dropped, and so are a `capa` that names no built layer (with its `dia`),
 * a broken `rincon` (and `editar` without one), a broken `seta`, `dia`, `acum`, `temp` or `viento` (and the default one, or one without its layer); a `dia` out of range is clamped: the address bar always says
 * what the page shows.
 */
export function canonicalParams(params, today = todayIso()) {
  const keys = ['lat', 'lon', 'hasta', 'dias', 'capa', 'seta', 'dia', 'acum', 'temp', 'viento', 'rincon', 'editar']
  if (!keys.some(k => params.has(k))) return null
  const view = parseView(params, today)
  const withView = view.point
    ? withWindow(withPoint(params, view.point), { until: view.until, days: view.days })
    : withPoint(params, null)
  const canonical = withCorner(withSpecies(withMeteo(withView, parseMeteo(params, today)), parseSpecies(params)), parseCorner(params))
  return canonical.toString() === params.toString() ? null : canonical
}
