// =====================================================
// The Meteo tab's data layers (pure, no React)
//
// One list for the segmented control, the URL and the legends. A layer with `ready: false` is shown
// with «Pronto» and `aria-disabled`; its placeholder panel opens only in development builds
// (SHOW_PREVIEWS), so production never shows fake figures. epic/observatory-meteo turns a layer on by
// setting its `ready` (navigation PRD, Q8). Only ready layers can be named in the URL (`capa`).
// =====================================================

export const SHOW_PREVIEWS = import.meta.env.DEV

/** `param`: its value in the URL's `capa`; `label` / `short`: i18n keys (full name, segment text). */
export const METEO_LAYERS = [
  { id: 'conditions', param: 'condiciones', label: 'obsLayerProbability', short: 'obsLayerProbability', ready: true },
  { id: 'rain', param: 'lluvia', label: 'obsLayerRain', short: 'obsLayerRain', ready: true },
  { id: 'temperature', param: 'temperatura', label: 'obsLayerTemperature', short: 'obsMeteoTempShort', ready: true },
  // Until its QA passes, wind is open only in development builds
  { id: 'wind', param: 'viento', label: 'obsLayerWind', short: 'obsLayerWind', ready: SHOW_PREVIEWS },
]

export const DEFAULT_METEO_LAYER = 'conditions'

export const meteoLayer = id => METEO_LAYERS.find(l => l.id === id) ?? null

/** The segment can be chosen: built, or a placeholder in a development build. */
export const canOpenLayer = layer => Boolean(layer && (layer.ready || SHOW_PREVIEWS))

/** The layer a URL's `capa` names, or null when it names none that is built. */
export function layerFromParam(raw) {
  const layer = METEO_LAYERS.find(l => l.param === raw)
  return layer?.ready ? layer.id : null
}

/** The URL's `capa` for a layer, or null when the layer cannot be linked to (not built yet). */
export function paramOfLayer(id) {
  const layer = meteoLayer(id)
  return layer?.ready ? layer.param : null
}

// ── Rain: accumulated over a window that ends on the day of the shared slider (PRD, Q2/Q3) ──

export const RAIN_PRESETS = [
  { id: '24h', days: 1, label: '24 h' },
  { id: '7d', days: 7, label: '7 d' },
  { id: '14d', days: 14, label: '14 d' },
  { id: '21d', days: 21, label: '21 d' },
]
export const DEFAULT_RAIN_PRESET = '7d'

// The six colours of the rain layer, transparent → light blue → blue → violet → garnet → dark garnet (the
// legend; the map paints the same values as literals, see rainLayer.js)
const RAIN_COLORS = [1, 2, 3, 4, 5, 6].map(n => `var(--meteo-rain-${n})`)

/**
 * One fixed scale per preset, always in mm (= l/m²), never fitted to the data on screen: `marks` are the
 * amounts of the six colours, evenly spaced on the legend and not in proportion to the mm (PRD, R2).
 * Up to the first one the layer is transparent; above the last the colour stays. 21 d keeps the 60–120 mm «good»
 * band of the observed zone's rain chart (the same measure as the score's PA21).
 */
export const RAIN_SCALES = {
  '24h': { colors: RAIN_COLORS, marks: [1, 5, 10, 20, 40, 60], unit: 'mm' },
  '7d': { colors: RAIN_COLORS, marks: [1, 10, 20, 40, 60, 100], unit: 'mm' },
  '14d': { colors: RAIN_COLORS, marks: [1, 15, 30, 60, 100, 150], unit: 'mm' },
  '21d': { colors: RAIN_COLORS, marks: [1, 20, 40, 60, 120, 180], unit: 'mm', band: { from: 60, to: 120 } },
}

// ── Temperature: one day's air maximum, average or minimum, corrected by altitude ──

/** The selector's values, in its order. `field`: the cell's figure in the answer; `param`: `temp` in the URL. */
export const TEMPERATURE_VALUES = [
  { id: 'max', field: 'tmax', label: 'obsMeteoTempMax', title: 'obsMeteoTempMaxTitle' },
  { id: 'avg', field: 'tavg', label: 'obsMeteoTempAvg', title: 'obsMeteoTempAvgTitle' },
  { id: 'min', field: 'tmin', label: 'obsMeteoTempMin', title: 'obsMeteoTempMinTitle' },
]
export const DEFAULT_TEMPERATURE_VALUE = 'avg'

// One colour every 5 °C, violet → blue → green → yellow → red → garnet (the legend and the day bar's
// band; the map paints the same values as literals, see temperatureLayer.js)
const TEMPERATURE_MARKS = [-10, -5, 0, 5, 10, 15, 20, 25, 30, 35, 40]

/**
 * One fixed scale for the three values, never fitted to the data on screen. The legend writes every
 * second mark (every 10 °C); below the first and above the last the end colour stays.
 */
export const TEMPERATURE_SCALE = {
  colors: TEMPERATURE_MARKS.map((_, i) => `var(--meteo-temp-${i + 1})`),
  marks: TEMPERATURE_MARKS, labelStep: 2, unit: '°C',
}

// ── Wind: one day's mean wind or maximum gust (the direction goes in arrows and in the card) ──

/** The selector's values, in its order. `field`: the cell's figure in the answer. */
export const WIND_VALUES = [
  { id: 'mean', field: 'mean', label: 'obsMeteoWindMean', title: 'obsMeteoWindMeanTitle' },
  { id: 'gust', field: 'gust', label: 'obsMeteoWindGust', title: 'obsMeteoWindGustTitle' },
]
export const DEFAULT_WIND_VALUE = 'mean'

// One colour per mark, calm almost transparent → teal → blue → violet (the legend; the map paints the
// same values as literals, see windLayer.js)
const WIND_COLORS = [1, 2, 3, 4, 5].map(n => `var(--meteo-wind-${n})`)

/** One fixed scale per value, in km/h, never fitted to the data on screen; the marks sit evenly on
 * the legend. */
export const WIND_SCALES = {
  mean: { colors: WIND_COLORS, marks: [5, 10, 20, 30, 40], unit: 'km/h' },
  gust: { colors: WIND_COLORS, marks: [30, 50, 70, 90, 110], unit: 'km/h' },
}
