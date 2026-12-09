// =====================================================
// Layer colours — the score bands as literal hex, for what Leaflet draws
//
// Leaflet renders SVG outside React's DOM, so CSS variables do not reach it (system/agents.spec.md,
// rule 10). BAND_HEX are the dark-theme values of --ui-score-<band>-fill (and -bar) in src/styles/tokens.css, the same
// as the zone's pills, calendar and thermometer. Change both together. MAP_HEX is what the layer and its legends use (see below).
// The light theme has no map layer yet (step 10 of the Observatory).
// The band of a score still comes from getScoreBand(); never compare against a threshold here.
// =====================================================
import { SCORE_BANDS, getScoreBand } from './scoreBands'

export const BAND_HEX = { high: '#4fa07c', good: '#889b4d', ok: '#ab9202', mid: '#cc824b', low: '#f5645d' }

// What the layer paints: the same as the pills, but the yellow is lighter. `hard-light` on the satellite multiplies the channels
// below 0.5 with the ground, and the pill's yellow (dark enough to hold a white figure) turned into a brown ochre over dark forest.
// The map carries no text, so it does not need that contrast. The legends show these, as they describe the layer.
export const MAP_HEX = { ...BAND_HEX, ok: '#e0c11a' }

// Low scores are common: they are drawn fainter so the map underneath is still readable
const BAND_OPACITY = { high: 0.62, good: 0.58, ok: 0.52, mid: 0.44, low: 0.34 }

// The alphas above are multiplied by a factor per basemap (a pixel's alpha tops out at 1). The layer is
// also blended with the map (see LAYER_BLEND in ObservatoryMap): `multiply` on the shaded relief, which
// keeps its black-and-white shading readable through the colour, and `hard-light` on the satellite, which
// lets the colour be strong (the factor was 0.8 with plain alpha and the heat map barely showed) while
// the ground still reads through it. Raise a factor for stronger colour, lower it to see more map.
export const ALPHA_SCALE_BY_BASEMAP = { satellite: 1.7, streets: 1.5, relief: 2 }
// A species out of its fruiting months is still scored (lower), and its picture is drawn at half the
// opacity: the map says where it would be best, and that it is not its season (decided 2026-12-09)
export const OUT_OF_SEASON_ALPHA = 0.5

/** Fill of one cell of the probability layer. */
export function cellFill(score) {
  const { key } = getScoreBand(score)
  return { fillColor: MAP_HEX[key], fillOpacity: BAND_OPACITY[key] }
}

/** The five bands from low to high, for the legends: [{ key, min, hex }], the colours the layer paints (in both themes). */
export const LEGEND_BANDS = [...SCORE_BANDS].reverse().map(b => ({ key: b.key, min: b.min, hex: MAP_HEX[b.key] }))

const toRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))

/** [r, g, b, alpha 0-255] of a score, for drawing pixels: same colour and opacity as cellFill. */
export function scoreRgba(score) {
  const { key } = getScoreBand(score)
  return [...toRgb(MAP_HEX[key]), Math.round(BAND_OPACITY[key] * 255)]
}
