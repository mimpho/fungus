// The day bar's weekly figures as one filled line down to 0, like the charts of the observed zone:
// rain in blue, conditions coloured by height with the five score bands. The temperature is a band
// instead, from the coldest day's minimum to the warmest day's maximum with the mean line on it,
// coloured by height with the layer's scale. The wind is a band too, in one colour: from the mean wind,
// its line, up to the highest gust. The forecast has a fainter fill and a dashed line. For one species,
// the months it does not fruit are striped and its conditions there drawn at a third (they are scored
// lower, out of season, and the map dims them too).
import { useId } from 'react'
import { addDays, daysBetween } from '../../lib/layerDays'
import { smoothArea, smoothPath, smoothPoints } from '../../lib/chartData'
import { BARS_PX, RAIN_FULL_MM, WIND_FULL_KMH, bandY, outOfSeasonSpans } from '../../lib/dayBar'
import { TEMPERATURE_SCALE } from '../../lib/meteoLayers'

const BLUE = 'var(--chart-acc-blue)' // ACC_BLUE of the observed zone's chart
const WIND_BAND = 'var(--meteo-wind-2)'
// Colour by score, from the bottom up: the stops of the zone chart's score line, at the middle of each
// band so each band reads as its own colour
const SCORE_STOPS = [[0, 'low'], [15, 'low'], [42.5, 'mid'], [62.5, 'ok'], [77.5, 'good'], [92.5, 'high'], [100, 'high']]

// What fills the height, and how a part of a week becomes a point. Rain is a sum, so a part of fewer
// than seven days is taken at its weekly pace (sum × 7 / days), or the line would dip wherever a week
// is cut; conditions and temperature need nothing
const LAYERS = {
  rain: { full: RAIN_FULL_MM, point: (value, days) => (value / days) * 7 },
  conditions: { full: 100, point: value => value },
  temperature: { point: value => value },
  wind: { point: value => value },
}
const W = 1000 // width of the drawing's own coordinates; it is stretched to the bar's
// What is left of the conditions out of season: the mask's grey (#555 ≈ a third of the opacity)
const OUT_OF_SEASON_MASK = '#555'

/**
 * The line's points, one per part of a week with a figure (the current week has two: real and forecast):
 * [{ x: 0-100, v }]. A part with days on the axis and no figure gives v null, which breaks the line.
 * `at` is the axis' day → percentage.
 */
function points(weeks, layer, first, total, today, at) {
  const out = []
  for (const week of weeks ?? []) {
    const parts = [
      { start: week.from, end: week.to < today ? week.to : addDays(today, -1), data: week.real },
      { start: week.from > today ? week.from : today, end: week.to, data: week.forecast },
    ]
    for (const p of parts) {
      if (p.start > p.end) continue
      const from = Math.max(0, daysBetween(first, p.start))
      const to = Math.min(total, daysBetween(first, p.end) + 1)
      if (to <= from) continue
      const { value, days, low, high } = p.data ?? {}
      // the wind's band rises from its line
      out.push({ x: (at(from) + at(to)) / 2, v: value == null || !days ? null : LAYERS[layer].point(value, days), low: layer === 'wind' ? value : low, high })
    }
  }
  return out
}

/** One closed shape per stretch of weeks with figures: along the highs, then back along the lows. */
function bandPath(all, x, y) {
  let d = '', run = []
  const flush = () => {
    if (run.length > 1) {
      const top = run.map(i => [x(i), y(all[i].high)])
      const bottom = run.map(i => [x(i), y(all[i].low)]).reverse()
      d += `${smoothPoints(top)}${smoothPoints(bottom, false)}Z`
    }
    run = []
  }
  all.forEach((p, i) => { if (p.v == null) flush(); else run.push(i) })
  flush()
  return d
}

/** A band with its line. `min` / `max`: what its height spans. `stops`: [offset 0-1, colour] when the
 * colour belongs to the height; without them the band has the one colour `flat`. */
function Band({ pts, id, layer, forecastStart, total, at, min, max, stops = null, flat = null }) {
  const all = [{ ...pts[0], x: 0 }, ...pts, { ...pts[pts.length - 1], x: 100 }]
  const x = i => (all[i].x / 100) * W
  const y = v => bandY(v, min, max)
  const split = forecastStart < total ? (at(Math.max(0, forecastStart)) / 100) * W : W
  const band = bandPath(all, x, y)
  const line = smoothPath(all.map(p => p.v), x, y)
  // A week between two without figures has no band to be part of: its range is a stroke, with a dot at the mean
  const lone = all.map((p, i) => (p.v != null && all[i - 1]?.v == null && all[i + 1]?.v == null ? i : null)).filter(i => i !== null)
  const stems = lone.map(i => `M${x(i).toFixed(1)},${y(all[i].low).toFixed(1)}V${y(all[i].high).toFixed(1)}`).join('')
  const dots = lone.map(i => `M${x(i).toFixed(1)},${y(all[i].v).toFixed(1)}h0.01`).join('')
  const paint = stops ? `url(#${id}colour)` : flat
  const stroke = { stroke: 'var(--color-cream)', strokeWidth: 2, fill: 'none', strokeLinejoin: 'round', strokeLinecap: 'round', vectorEffect: 'non-scaling-stroke' }
  const drawing = (clip, opacity, dash) => (
    <g clipPath={`url(#${id}${clip})`}>
      <path d={band} fill={paint} fillOpacity={opacity} />
      {stems && <path d={stems} stroke={paint} strokeWidth="4" fill="none" opacity={opacity} vectorEffect="non-scaling-stroke" />}
      <path d={line} style={{ ...stroke, strokeDasharray: dash }} />
      {dots && <path data-testid="day-bar-dot" d={dots} style={{ ...stroke, strokeWidth: 4 }} />}
    </g>
  )
  return (
    <svg data-testid="day-bar-area" data-layer={layer} className="absolute inset-x-0 top-0 w-full overflow-visible" height={BARS_PX} viewBox={`0 0 ${W} ${BARS_PX}`} preserveAspectRatio="none">
      <defs>
        {stops && (
          // the colour belongs to the height, as on the map's legend
          <linearGradient id={`${id}colour`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={BARS_PX} y2={0}>
            {stops.map(([offset, colour]) => <stop key={offset} offset={offset} style={{ stopColor: colour }} />)}
          </linearGradient>
        )}
        <clipPath id={`${id}past`}><rect x="0" y="-4" width={split} height={BARS_PX + 8} /></clipPath>
        <clipPath id={`${id}ahead`}><rect x={split} y="-4" width={W - split} height={BARS_PX + 8} /></clipPath>
      </defs>
      {drawing('past', 0.75)}
      {drawing('ahead', 0.35, '4 3')}
    </svg>
  )
}

/**
 * `height`: of the conditions' and rain's drawing (the bands of temperature and wind keep the bar's).
 * `months`: the fruiting months of the species the conditions are for (none = the whole year).
 */
export function DayArea({ weeks, layer, first, total, today, forecastStart, at, height = BARS_PX, months = null }) {
  const id = useId().replace(/:/g, '')
  const pts = points(weeks, layer, first, total, today, at)
  if (!pts.length) return null
  const band = { pts, id, layer, forecastStart, total, at }
  if (layer === 'temperature') {
    const { marks, colors } = TEMPERATURE_SCALE
    const min = marks[0], max = marks[marks.length - 1]
    return <Band {...band} min={min} max={max} stops={marks.map((mark, i) => [(mark - min) / (max - min), colors[i]])} />
  }
  if (layer === 'wind') return <Band {...band} min={0} max={WIND_FULL_KMH} flat={WIND_BAND} />
  // the line reaches both ends of the axis
  const all = [{ x: 0, v: pts[0].v }, ...pts, { x: 100, v: pts[pts.length - 1].v }]
  const values = all.map(p => p.v)
  const { full } = LAYERS[layer]
  const rain = layer === 'rain'
  const x = i => (all[i].x / 100) * W
  const y = v => height - (Math.min(v, full) / full) * height
  const peak = Math.max(1, ...values.map(v => v ?? 0))
  const split = forecastStart < total ? (at(Math.max(0, forecastStart)) / 100) * W : W
  const line = smoothPath(values, x, y)
  const area = smoothArea(values, x, y, height)
  // A figure between two parts without one has no line to be part of: it is marked with a dot
  const dots = values
    .map((v, i) => (v != null && values[i - 1] == null && values[i + 1] == null ? `M${x(i).toFixed(1)},${y(v).toFixed(1)}h0.01` : ''))
    .join('')
  const paint = `url(#${id}colour)`
  // the stretches out of the species' months, in the drawing's coordinates
  const off = layer === 'conditions'
    ? outOfSeasonSpans(first, total, months).map(([a, b]) => [(at(a) / 100) * W, (at(b) / 100) * W])
    : []
  const stroke = { stroke: rain ? BLUE : paint, strokeWidth: 2, fill: 'none', strokeLinejoin: 'round', strokeLinecap: 'round', vectorEffect: 'non-scaling-stroke' }
  // Rain fades out towards 0 mm; conditions keep their colour all the way down, only fainter than the line
  const fill = rain ? { fill: `url(#${id}fill)`, opacity: 1 } : { fill: paint, opacity: 0.4 }

  return (
    <svg data-testid="day-bar-area" data-layer={layer} className="absolute inset-x-0 top-0 w-full overflow-visible" height={height} viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none">
      <defs>
        {rain ? (
          // from transparent at 0 mm to full at the highest week on the bar, as in the chart
          <linearGradient id={`${id}fill`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={height} y2={y(peak)}>
            <stop offset="0" stopColor={BLUE} stopOpacity="0.15" />
            <stop offset="1" stopColor={BLUE} stopOpacity="0.85" />
          </linearGradient>
        ) : (
          // the colour belongs to the height: red low, green high
          <linearGradient id={`${id}colour`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={height} y2={0}>
            {SCORE_STOPS.map(([score, key]) => (
              <stop key={score} offset={score / 100} style={{ stopColor: `var(--meteo-bar-${key})` }} />
            ))}
          </linearGradient>
        )}
        <clipPath id={`${id}past`}><rect x="0" y="-4" width={split} height={height + 8} /></clipPath>
        <clipPath id={`${id}ahead`}><rect x={split} y="-4" width={W - split} height={height + 8} /></clipPath>
        {off.length > 0 && (
          <>
            <pattern id={`${id}stripes`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="var(--color-cream)" strokeOpacity="0.12" strokeWidth="4" />
            </pattern>
            <mask id={`${id}season`} maskUnits="userSpaceOnUse" x="0" y="-4" width={W} height={height + 8}>
              <rect x="0" y="-4" width={W} height={height + 8} fill="white" />
              {off.map(([a, b]) => <rect key={a} x={a} y="-4" width={b - a} height={height + 8} fill={OUT_OF_SEASON_MASK} />)}
            </mask>
          </>
        )}
      </defs>
      {off.map(([a, b]) => <rect key={a} data-testid="day-bar-off-season" x={a} y="0" width={b - a} height={height} fill={`url(#${id}stripes)`} />)}
      <g mask={off.length ? `url(#${id}season)` : undefined}>
      <g clipPath={`url(#${id}past)`}>
        <path d={area} fill={fill.fill} fillOpacity={fill.opacity} />
        <path d={line} style={stroke} />
        {dots && <path data-testid="day-bar-dot" d={dots} style={{ ...stroke, strokeWidth: 4 }} />}
      </g>
      {/* the forecast: a fainter fill and a dashed line */}
      <g clipPath={`url(#${id}ahead)`}>
        <path d={area} fill={fill.fill} fillOpacity={fill.opacity * 0.4} />
        <path d={line} style={{ ...stroke, strokeDasharray: '4 3' }} />
        {dots && <path d={dots} style={{ ...stroke, strokeWidth: 4 }} />}
      </g>
      </g>
    </svg>
  )
}
