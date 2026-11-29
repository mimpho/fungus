// =====================================================
// Wind layer — one day's mean wind or maximum gust, smoothed into one picture
//
// The backend answers the day's mean wind, maximum gust and dominant direction of every cell (see
// layer_wind.py). The speed painted is blended on rain's grid with rain's weights: at a cell's centre
// only that cell counts. Nothing is corrected by altitude or relief. A cell without data is hatched and
// the picture is cut along Catalonia's boundary. The direction at a spot is the blend of the cells'
// directions as unit vectors, never of degrees; where they nearly cancel out there is none. The card
// and the arrows (windArrows.js) read the same computation as the picture.
// Pure functions: no React, no Leaflet.
// =====================================================
import { HATCH, SLACK, clipToCatalonia, footprints, inCataloniaOutline, mercY, outside, rainGrid, weight } from './rainLayer'
import { WIND_SCALES, WIND_VALUES } from './meteoLayers'

// The colour of each mark, the same five for both scales. Literal values: the canvas cannot read CSS
// vars. Keep them equal to --meteo-wind-1…5 in tokens.css (the legend)
const WIND_HEX = ['#9fdccb', '#4fb3ad', '#2f79a8', '#4a45a5', '#5b1f72']
const WIND_RGB = WIND_HEX.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)))
// Opacity of each mark's colour, before the base map's: calm is almost transparent, the first mark faint
const WIND_STOP_ALPHA = [0.28, 0.85, 0.92, 0.96, 1]

export const WIND_ALPHA_BY_BASEMAP = { satellite: 0.72, streets: 0.62, relief: 0.68 }

// Below this length of the mean unit vector the directions cancel out (VARIABLE_BELOW in layer_wind.py)
export const VARIABLE_BELOW = 0.2

export const windGrid = rainGrid

/** [r, g, b, a] of a speed in km/h: colour and opacity go linearly from one mark to the next and stay
 * at the last one; from 0 to the first mark it fades in. `a` is 0-1, before the base map's opacity. */
export function windRgba(kmh, marks) {
  if (!(kmh > 0)) return [...WIND_RGB[0], 0]
  if (kmh < marks[0]) return [...WIND_RGB[0], (kmh / marks[0]) * WIND_STOP_ALPHA[0]]
  for (let i = 1; i < marks.length; i++) {
    if (kmh > marks[i]) continue
    const t = (kmh - marks[i - 1]) / (marks[i] - marks[i - 1])
    const a = WIND_RGB[i - 1], b = WIND_RGB[i]
    const alpha = WIND_STOP_ALPHA[i - 1] + t * (WIND_STOP_ALPHA[i] - WIND_STOP_ALPHA[i - 1])
    return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2]), alpha]
  }
  return [...WIND_RGB[WIND_RGB.length - 1], WIND_STOP_ALPHA[WIND_STOP_ALPHA.length - 1]]
}

/** RGBA pixels (Uint8ClampedArray, W x H of the grid) of one value (`field`). `alpha` multiplies. */
export function paintWind(grid, cells, field, marks, alpha = 1) {
  const { width: W, height: H, reach } = grid
  const owner = footprints(grid)
  const num = new Float32Array(W * H), den = new Float32Array(W * H)
  cells.forEach((cell, i) => {
    const g = reach[i]
    if (!g || cell[field] == null) return
    for (let r = g.r0; r <= g.r1; r++) {
      for (let c = g.c0; c <= g.c1; c++) {
        const p = r * W + c
        const w = weight(g, r, c)
        num[p] += w * cell[field]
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
    const [r, g, b, a] = windRgba(num[p] / den[p], marks)
    rgba[o] = r; rgba[o + 1] = g; rgba[o + 2] = b; rgba[o + 3] = 255 * a * alpha
  }
  return rgba
}

/** The direction (whole degrees it comes from) of a weighted sum of unit vectors, or null where they
 * nearly cancel out. `x` east, `y` north, `den` the sum of the weights. */
export function directionOf(x, y, den) {
  if (!(den > 0) || Math.hypot(x, y) / den < VARIABLE_BELOW) return null
  return (Math.round((Math.atan2(x, y) * 180) / Math.PI) + 360) % 360
}

/** Which of the eight compass points (0 = north, clockwise) a direction falls in. */
export const compassPoint = degrees => Math.round(degrees / 45) % 8

/**
 * What the layer says at one spot, on the pixel that holds it, with the picture's own blend:
 * { status, values: { mean, gust, dir | null } | null } with the status of the cell the spot is in
 * ('measured' | 'estimated' | 'no_data'); null outside Catalonia or beyond every cell's reach. A cell
 * estimated with no direction counts in the blend as pointing nowhere. A spot that no footprint holds
 * is 'estimated'. `grid` is windGrid(cells). (The card's figures and the arrows.)
 */
export function windValueAt(grid, cells, lat, lon) {
  if (!grid || !cells?.length) return null
  if (!inCataloniaOutline(lat, lon)) return null
  const { width: W, height: H, bounds: b, reach } = grid
  const row = Math.floor(((mercY(b.north) - mercY(lat)) / (mercY(b.north) - mercY(b.south))) * H)
  const col = Math.floor(((lon - b.west) / (b.east - b.west)) * W)
  if (row < 0 || row >= H || col < 0 || col >= W) return null
  let own = null, best = Infinity, mean = 0, gust = 0, x = 0, y = 0, den = 0
  cells.forEach((cell, i) => {
    const g = reach[i]
    if (!g) return
    const o = outside(g, row, col)
    if (o <= 1 + SLACK && o < best) { best = o; own = cell }
    if (cell.mean == null) return // the speeds come or go together
    const w = weight(g, row, col)
    mean += w * cell.mean
    gust += w * cell.gust
    den += w
    if (cell.dir == null) return
    const rad = (cell.dir * Math.PI) / 180
    x += w * Math.sin(rad)
    y += w * Math.cos(rad)
  })
  if (own && own.mean == null) return { status: own.status, values: null }
  if (den === 0) return null
  return {
    status: own ? own.status : 'estimated',
    values: { mean: mean / den, gust: gust / den, dir: directionOf(x, y, den) },
  }
}

/**
 * What the point card says of the answer `data` of /layer/wind at one spot:
 * { values (null = no data), estimated, date | null, forecast: 'day' | 'part' | null,
 * since: the first day with figures when the day shown is before it, else null }.
 */
export function windAtPoint(data, grid, lat, lon) {
  const since = data.data_from && data.date && data.date < data.data_from ? data.data_from : null
  const at = data.date ? windValueAt(grid, data.cells, lat, lon) : null
  if (!at) return { values: null, estimated: false, date: data.date, forecast: null, since }
  return {
    values: at.values,
    estimated: at.status === 'estimated',
    date: data.date,
    forecast: data.basis === 'forecast' ? 'day' : data.includes_forecast ? 'part' : null,
    since,
  }
}

/**
 * Picture of the layer for Leaflet, or null if there is nothing to draw: { url, bounds }.
 * `data` is the answer of /layer/wind and `value` the id of the value shown ('mean' | 'gust').
 */
export function windOverlay(data, value, { alpha = 1 } = {}) {
  const field = WIND_VALUES.find(v => v.id === value)?.field
  const grid = field && data.date ? windGrid(data.cells) : null
  if (!grid) return null
  const canvas = document.createElement('canvas')
  canvas.width = grid.width
  canvas.height = grid.height
  const ctx = canvas.getContext('2d')
  const pixels = paintWind(grid, data.cells, field, WIND_SCALES[value].marks, alpha)
  ctx.putImageData(new ImageData(pixels, grid.width, grid.height), 0, 0)
  clipToCatalonia(ctx, grid)
  const b = grid.bounds
  return { url: canvas.toDataURL('image/png'), bounds: [[b.south, b.west], [b.north, b.east]] }
}
