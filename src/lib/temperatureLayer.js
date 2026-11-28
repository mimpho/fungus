// =====================================================
// Temperature layer — one day's air temperature, shifted to each pixel's elevation
//
// The backend answers the minimum, average and maximum of every cell at the cell's mean elevation,
// with how much the air cools with height (see layer_temperature.py). The cells around a pixel are
// first taken to sea level, blended with rain's grid and weights, and the result is brought to the
// pixel's own elevation, read from the elevation raster. So altitude is counted once: at a cell's
// centre, on ground at its mean elevation, the figure is the stored one. Colour and card come from
// the same number. A cell without data is hatched, and the picture is cut along Catalonia's
// boundary. A pixel at elevation 0 is painted too: the raster's coarse steps read the low coast
// as 0. Without the raster nothing is painted: an uncorrected temperature would wear the same colours.
// Pure functions: no React, no Leaflet.
// =====================================================
import { reliefGrid } from './reliefLayer'
import { HATCH, SLACK, clipToCatalonia, footprints, inCataloniaOutline, mercY, outside, weight } from './rainLayer'
import { TEMPERATURE_SCALE, TEMPERATURE_VALUES } from './meteoLayers'

// The colour of each mark of the scale. Literal values: the canvas cannot read CSS vars. Keep them
// equal to --meteo-temp-1…11 in tokens.css (the legend)
const TEMPERATURE_HEX = ['#6b3fa0', '#4a55b5', '#3b7fd0', '#58b4d1', '#7cc6a4', '#b9d77a', '#f0d65c', '#ee9f3c', '#dc5a2e', '#a82226', '#5e0f24']
const TEMPERATURE_RGB = TEMPERATURE_HEX.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)))

// Opacity of the layer per base map, with plain alpha, as rain
export const TEMPERATURE_ALPHA_BY_BASEMAP = { satellite: 0.72, streets: 0.62, relief: 0.68 }

/** [r, g, b] of a temperature: linear from one mark to the next; beyond the ends the end colour stays. */
export function temperatureRgb(celsius) {
  const marks = TEMPERATURE_SCALE.marks
  if (celsius <= marks[0]) return TEMPERATURE_RGB[0]
  for (let i = 1; i < marks.length; i++) {
    if (celsius > marks[i]) continue
    const t = (celsius - marks[i - 1]) / (marks[i] - marks[i - 1])
    const a = TEMPERATURE_RGB[i - 1], b = TEMPERATURE_RGB[i]
    return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])]
  }
  return TEMPERATURE_RGB[TEMPERATURE_RGB.length - 1]
}

/** A cell's figure as it would be at sea level, or null without one. `rate` is in °C per metre. */
const atSeaLevel = (cell, field, rate) => (cell[field] == null ? null : cell[field] + rate * cell.elevation_m)

/** RGBA pixels (Uint8ClampedArray, W x H of the grid) of one value (`field`). `alpha` is the layer's opacity. */
export function paintTemperature(grid, cells, field, rate, alpha = 1) {
  const { width: W, height: H, reach, elev } = grid
  const owner = footprints(grid)
  const num = new Float32Array(W * H), den = new Float32Array(W * H)
  cells.forEach((cell, i) => {
    const g = reach[i]
    const value = atSeaLevel(cell, field, rate)
    if (!g || value === null) return
    for (let r = g.r0; r <= g.r1; r++) {
      for (let c = g.c0; c <= g.c1; c++) {
        const p = r * W + c
        const w = weight(g, r, c)
        num[p] += w * value
        den[p] += w
      }
    }
  })
  const rgba = new Uint8ClampedArray(W * H * 4)
  for (let p = 0; p < W * H; p++) {
    const i = owner[p]
    const o = p * 4
    if (i >= 0 && cells[i][field] == null) {
      const stripe = (p % W + Math.floor(p / W)) % HATCH.period
      if (stripe < 2 * HATCH.width) rgba.set(stripe < HATCH.width ? HATCH.dark : HATCH.light, o)
      continue
    }
    if (den[p] === 0) continue
    const [r, g, b] = temperatureRgb(num[p] / den[p] - rate * elev[p])
    rgba[o] = r; rgba[o + 1] = g; rgba[o + 2] = b; rgba[o + 3] = 255 * alpha
  }
  return rgba
}

/**
 * What the layer says at one spot, on the pixel that holds it, with the picture's own computation:
 * { status, values: { tmin, tavg, tmax } | null } with the status of the cell the spot is in
 * ('measured' | 'estimated' | 'no_data'); null outside Catalonia or beyond every cell's reach. A
 * spot that no footprint holds is 'estimated'. `grid` is reliefGrid(raster, cells). (The point
 * card's figures.)
 */
export function temperatureValueAt(grid, cells, rate, lat, lon) {
  if (!grid || grid.flat || !cells?.length) return null
  if (!inCataloniaOutline(lat, lon)) return null
  const { width: W, height: H, bounds: b, reach, elev } = grid
  const row = Math.floor(((mercY(b.north) - mercY(lat)) / (mercY(b.north) - mercY(b.south))) * H)
  const col = Math.floor(((lon - b.west) / (b.east - b.west)) * W)
  if (row < 0 || row >= H || col < 0 || col >= W) return null
  const fields = TEMPERATURE_VALUES.map(v => v.field)
  const sums = fields.map(() => 0)
  let own = null, best = Infinity, den = 0
  cells.forEach((cell, i) => {
    const g = reach[i]
    if (!g) return
    const o = outside(g, row, col)
    if (o <= 1 + SLACK && o < best) { best = o; own = cell }
    if (cell[fields[0]] == null) return // the three come or go together
    const w = weight(g, row, col)
    fields.forEach((field, k) => { sums[k] += w * atSeaLevel(cell, field, rate) })
    den += w
  })
  if (own && own[fields[0]] == null) return { status: own.status, values: null }
  if (den === 0) return null
  const drop = rate * elev[row * W + col]
  return {
    status: own ? own.status : 'estimated',
    values: Object.fromEntries(fields.map((field, k) => [field, sums[k] / den - drop])),
  }
}

/** °C per metre, from the rate the answer carries. */
export const lapsePerMetre = data => data.lapse_c_per_100m / 100

/**
 * What the point card says of the answer `data` of /layer/temperature at one spot:
 * { values (null = no data), estimated, date | null, forecast: 'day' (a forecast day) | 'part' (a past day
 * still as it was forecast) | null }. `grid` is reliefGrid(raster, data.cells).
 */
export function temperatureAtPoint(data, grid, lat, lon) {
  const at = data.date ? temperatureValueAt(grid, data.cells, lapsePerMetre(data), lat, lon) : null
  if (!at) return { values: null, estimated: false, date: null, forecast: null }
  return {
    values: at.values,
    estimated: at.status === 'estimated',
    date: data.date,
    forecast: data.basis === 'forecast' ? 'day' : data.includes_forecast ? 'part' : null,
  }
}

/**
 * Picture of the layer for Leaflet, or null if there is nothing to draw: { url, bounds }.
 * `data` is the answer of /layer/temperature, `raster` the elevation raster and `value` the id of
 * the value shown ('max' | 'avg' | 'min').
 */
export function temperatureOverlay(data, raster, value, { alpha = 1 } = {}) {
  const field = TEMPERATURE_VALUES.find(v => v.id === value)?.field
  const grid = field && raster && data.date ? reliefGrid(raster, data.cells) : null
  if (!grid) return null
  const canvas = document.createElement('canvas')
  canvas.width = grid.width
  canvas.height = grid.height
  const ctx = canvas.getContext('2d')
  const pixels = paintTemperature(grid, data.cells, field, lapsePerMetre(data), alpha)
  ctx.putImageData(new ImageData(pixels, grid.width, grid.height), 0, 0)
  clipToCatalonia(ctx, grid)
  const b = grid.bounds
  return { url: canvas.toDataURL('image/png'), bounds: [[b.south, b.west], [b.north, b.east]] }
}
