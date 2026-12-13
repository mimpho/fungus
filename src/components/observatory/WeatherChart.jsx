import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Table2 } from 'lucide-react'
import { useApp } from '../../contexts/AppContext'
import { Tabs } from '../ui/Tabs'
import { ObsSelect } from './ObsSelect'
import { useIsPhone } from '../../hooks/useIsPhone'
import { ObsModal } from './ObsModal'
import { Timeline } from './Timeline'
import { SCORE_BANDS, getScoreBand } from '../../lib/scoreBands'
import { ScorePill } from '../ui/ScorePill'
import {
  TABS, fmt, indexAt, labelIndexes, niceRange, smoothArea, smoothPath, smoothPoints, scaleY, ticks, tableRow, eventText,
} from '../../lib/chartData'
import { fill, formatDay } from '../../lib/thermometer'
import { addDays } from '../../lib/layerDays'
import { rainRgba } from '../../lib/rainLayer'
import { RAIN_SCALES } from '../../lib/meteoLayers'
import { dragWindow } from '../../lib/timeline'
import { EventsList } from './EventsList'

// Literal colours: the chart is SVG drawn from numbers, the same in both themes.
const RAIN = 'var(--chart-rain)', AIR = 'var(--chart-air)', SOIL = 'var(--chart-soil)', SOIL_DARK = 'var(--chart-soil-dark)', RANGE_RED = 'var(--chart-range-red)', ACC_BLUE = 'var(--chart-acc-blue)', GOOD = 'var(--chart-good)', WARN = 'var(--chart-warn)', WIND = 'var(--chart-wind)', WIND_LINE = 'var(--chart-wind-line)'
const CREAM = 'rgb(var(--color-cream-rgb))'
const MARK = 'var(--drag-point)'
const NOTICE_MS = 3000 // how long the notice of the limit stays after trying to pass it
const NOTICE_PX = 240 // its widest usual width, to keep it inside the plot
const LIMIT_COLOR = { activation: RAIN, moisture: SOIL, temperature: AIR, drying: WIND }
const LIMIT_NAME = { activation: 'obsThFActivation', moisture: 'obsThFMoisture', temperature: 'obsThFTemperature', drying: 'obsThFHeatDry' }
const TAB_KEY = { score: 'obsChTabScore', rain: 'obsChTabRain', temp: 'obsChTabTemp', hum: 'obsChTabHum', wind: 'obsChTabWind' }
// Max–min band: colour follows the temperature itself (blue cold, red hot), the same on every day
// Literal channels on purpose: tempColor() interpolates them numerically, which a CSS variable cannot do (commented exception of the colour tokens)
const TEMP_COLORS = [[-5, [47, 107, 179]], [5, [90, 167, 201]], [15, [224, 182, 74]], [25, [217, 98, 43]], [35, [192, 57, 43]]]
const tempColor = t => {
  const a = TEMP_COLORS
  if (t <= a[0][0]) return `rgb(${a[0][1]})`
  for (let i = 1; i < a.length; i++) {
    if (t <= a[i][0]) {
      const k = (t - a[i - 1][0]) / (a[i][0] - a[i - 1][0])
      return `rgb(${a[i - 1][1].map((c, j) => Math.round(c + (a[i][1][j] - c) * k))})`
    }
  }
  return `rgb(${a[a.length - 1][1]})`
}
const TEMP_BAND_OPACITY = 0.55
// Middle of each score band (see scoreBands.js), bottom to top; the ends repeat the first and last colour
const SCORE_STOPS = [[0, 'low'], [15, 'low'], [42.5, 'mid'], [62.5, 'ok'], [77.5, 'good'], [92.5, 'high'], [100, 'high']]
const HEIGHT = 300, TOP = 30, BOTTOM = 272, LEFT_DEFAULT = 40
// The room at the plot's right: more when the rain tab draws the accumulated rain's axis there
const RIGHT_DEFAULT = 12, RIGHT_AXIS = 44
// On a phone the plot's box runs this far into the card's padding (`-mr-3`, 0.75rem of the 18px root)
const PHONE_BLEED = 13.5
const RAIN_MAX_MM = 40

const stroke = (color, width, dash, opacity = 1) => ({ stroke: color, strokeWidth: width, strokeDasharray: dash, strokeOpacity: opacity, fill: 'none', strokeLinejoin: 'round', strokeLinecap: 'round' })

/** Width in pixels of an element, kept up to date: the chart is drawn at real size so its text stays readable. */
function useWidth(ref, fallback = 640) {
  const [w, setW] = useState(fallback)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const read = () => setW(Math.max(280, Math.floor(el.getBoundingClientRect().width)))
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return w
}

/** Lines of the tooltip of a day ahead (score tab): its score, where it comes from, and the weather. */
function futureTipLines(f, t, lang) {
  return [
    [t.obsChScore, `${f.score} · ${t[getScoreBand(f.score).obsKey]}`],
    [f.basis === 'forecast' ? t.obsChBasisForecast : t.obsChBasisEstimate, ''],
    [t.obsChMax, `${fmt(f.temp_max_c, lang)} °C`],
    [t.obsChMin, `${fmt(f.temp_min_c, lang)} °C`],
    [t.obsChRainDay, `${fmt(f.precipitation_mm, lang)} mm`],
  ]
}

/** Lines of the tooltip of one day on one tab: [label, value]. */
function tipLines(tab, d, t, lang) {
  const c = d.climate
  if (!c) return [[t.obsChNoData, '']]
  if (tab === 'score') {
    const out = [[t.obsChScore, d.v2 ? `${d.v2.score} · ${t[getScoreBand(d.v2.score).obsKey]}` : '–']]
    if (d.v2?.limiting_factor) out.push([t.obsChLimits, t[LIMIT_NAME[d.v2.limiting_factor]] ?? ''])
    return out
  }
  if (tab === 'rain') return [[t.obsChRainDay, `${fmt(c.precipitation_mm, lang)} mm`], [t.obsChRainAcc, `${fmt(d.acc, lang)} mm`]]
  if (tab === 'temp') return [[t.obsChMax, `${fmt(c.temp_max_c, lang)} °C`], [t.obsChAvg, `${fmt(c.temp_avg_c, lang)} °C`], [t.obsChMin, `${fmt(c.temp_min_c, lang)} °C`], [t.obsChSoil, `${fmt(c.soil_temp_c, lang)} °C`]]
  if (tab === 'hum') return [[t.obsChHumidity, `${c.humidity_pct} %`]]
  return [[t.obsChWindMax, `${c.wind_kmh} km/h`]]
}

function legendFor(tab, layers, species, t, future = []) {
  if (tab === 'score') {
    const out = [{ color: CREAM, label: t.obsChLegScore }]
    if (future.some(f => f.basis === 'forecast')) out.push({ color: CREAM, label: t.obsChLegForecast, dots: true })
    if (future.some(f => f.basis === 'estimate')) out.push({ color: CREAM, label: t.obsChLegEstimate, dots: true, opacity: 0.5 })
    return out
  }
  // The weather tabs say what the dotted part is when there is forecast ahead
  if (future.some(f => f.weather)) {
    return [...legendFor(tab, layers, species, t), { color: CREAM, label: t.obsChLegForecast, dots: true }]
  }
  if (tab === 'rain') {
    const out = [{ color: RAIN, label: t.obsChRainDay, box: true }]
    if (layers.acc) out.push({ color: ACC_BLUE, label: t.obsChRainAcc })
    return out
  }
  if (tab === 'temp') {
    const out = [{ color: CREAM, label: t.obsChAvg }, { color: SOIL_DARK, label: t.obsChSoil, dash: true }, { color: AIR, label: t.obsChMaxMinBand, box: true, tempGradient: true }]
    if (species) out.push({ color: RANGE_RED, label: t.obsChSpeciesRange, dots: true })
    return out
  }
  if (tab === 'hum') return [{ color: ACC_BLUE, label: t.obsChHumidity }, { color: GOOD, label: t.obsChHumOptimum, box: true, faint: true }, { color: WARN, label: t.obsChBrakeLine, dash: true }]
  return [{ color: WIND_LINE, label: t.obsChWindMax }]
}

/** The drawing itself: one SVG per tab, with the events of the window on top. */
function Chart({ vm, tab, layers, range, width, future, tail, mark, pan, canPick, reach, onPickDay, onEvent, compact = false }) {
  const { t, lang } = useApp()
  // Compact (phone): no gutter for the axis numbers; they are written inside the plot, at its left, and
  // the names of the bands go at its right, so the plot starts where the card's content starts
  const LEFT = compact ? 0 : LEFT_DEFAULT
  const svgRef = useRef(null)
  const gid = `g${useId().replace(/:/g, '')}`
  const [hover, setHover] = useState(null)
  // The event circle under the mouse (or with the focus): its title is shown next to it
  const [over, setOver] = useState(null)
  // Every tab: the real days after the window (see ChartSection) go on after it
  const days = useMemo(() => (tail.length ? [...vm.days, ...tail] : vm.days), [vm.days, tail])
  const R = days.length - vm.days.length
  const N = days.length
  // Then the days ahead of the last one with data, the same on every tab, so that the zone's day does not
  // move when the tab changes. The score tab draws their score; the others their weather, where there is forecast
  const ahead = future
  const F = ahead.length
  const NT = N + F
  const strip = tab === 'score' && layers.limit
  const rightAxis = tab === 'rain' && layers.acc
  const height = HEIGHT + (strip ? 26 : 0)
  const right = rightAxis ? RIGHT_AXIS : RIGHT_DEFAULT
  const plotW = Math.max(60, width - LEFT - right)
  const step = plotW / NT
  const cx = i => LEFT + step * i + step / 2
  const bw = Math.max(2, Math.min(30, step * 0.8))

  const g = useMemo(() => {
    const c = [...days.map(d => d.climate), ...ahead.map(f => f.weather)]
    const num = f => c.filter(Boolean).map(f)
    if (tab === 'score') return { lo: 0, hi: 100, step: 25, extra: [0, 30, 55, 70, 85, 100] }
    if (tab === 'rain') {
      const maxAcc = Math.max(0, ...days.map(d => d.acc ?? 0), ...ahead.map(f => (f.weather ? f.acc ?? 0 : 0)))
      return { lo: 0, hi: RAIN_MAX_MM, step: 10, accMax: Math.max(240, Math.ceil(maxAcc / 60) * 60) }
    }
    if (tab === 'temp') {
      const lows = [...num(x => x.temp_min_c), ...(range ? [range.min] : [])]
      const highs = [...num(x => x.temp_max_c), ...(range ? [range.max] : [])]
      return { ...niceRange(Math.min(...lows, 5), Math.max(...highs, 35), 5, 5, 35), step: 5 }
    }
    if (tab === 'hum') return { ...niceRange(Math.min(...num(x => x.humidity_pct), 100), 100, 10, 40, 100), step: 10 }
    return { ...niceRange(0, Math.max(0, ...num(x => x.wind_kmh)), 5, 0, 20), step: 5 }
  }, [days, ahead, tab, range])

  const y = scaleY(g.lo, g.hi, BOTTOM, TOP)
  const yAcc = g.accMax ? scaleY(0, g.accMax, BOTTOM, TOP) : null
  const gridValues = g.extra ?? ticks(g.lo, g.hi, g.step)
  const unit = { score: '', rain: '', temp: '°', hum: '', wind: '' }[tab]
  const dateAt = i => (i < N ? days[i].date : ahead[i - N].date)
  // Where a day is in the plot, among the days or the ones ahead; -1 when this tab does not draw it
  const indexOfDay = iso => {
    const i = days.findIndex(d => d.date === iso)
    if (i >= 0) return i
    const j = ahead.findIndex(f => f.date === iso)
    return j >= 0 ? N + j : -1
  }
  // The zone's day, marked as the date slider's cursor: a line, a handle on the axis and the date under it.
  // While its handle is dragged, the day under the pointer (`scrub`)
  const [scrub, setScrub] = useState(null)
  const shownMark = scrub ?? mark
  const at = shownMark ? indexOfDay(shownMark) : -1
  const markText = at >= 0 ? formatDay(shownMark, lang) : ''
  const markW = Math.max(52, markText.length * 6.6 + 16)
  const markX = at >= 0 ? Math.min(width - markW / 2, Math.max(markW / 2, cx(at))) : null
  const markScore = at < 0 || tab !== 'score' ? null : at < N ? days[at].v2?.score ?? null : ahead[at - N].score
  // The axis leaves out the dates the mark's would run into
  const xLabels = labelIndexes(NT, Math.floor(plotW / 64)).filter(i => markX === null || Math.abs(cx(i) - markX) > markW / 2 + 22)

  // Dragging the chart moves the window over the series, like the timeline: the days follow the
  // pointer, the window is only committed on release. A click or a tap with no drag picks the day (if it
  // can be the zone's date) and its box stays open where the day ends up; a gesture the browser cancels
  // to scroll the page picks nothing.
  const panRef = useRef(null)
  const [panning, setPanning] = useState(false)
  const picked = useRef(null)
  useEffect(() => {
    const i = picked.current === mark ? indexOfDay(mark) : -1
    picked.current = null
    setHover(i >= 0 ? i : null)
  }, [mark]) // eslint-disable-line react-hooks/exhaustive-deps

  function down(e) {
    pick(e)
    if (!pan) return
    if (e.button > 0) return
    // A finger shakes more than a mouse
    panRef.current = { x0: e.clientX, y0: e.clientY, slop: e.pointerType === 'mouse' ? 4 : 8, step0: step, start: pan.win, latest: pan.win, moved: false, strayed: false }
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch (_e) { /* not essential */ }
  }

  function move(e) {
    const d = panRef.current
    if (!d) { pick(e); return }
    const dx = e.clientX - d.x0
    if (Math.abs(e.clientY - d.y0) >= d.slop) d.strayed = true
    if (!d.moved && Math.abs(dx) < d.slop) { pick(e); return }
    if (!d.moved) { d.moved = true; setPanning(true); setHover(null) }
    d.latest = dragWindow(d.start, 'move', -dx / d.step0, pan.bounds)
    pan.onDraft(d.latest)
  }

  function up(e) {
    const d = panRef.current
    panRef.current = null
    if (!d) return
    if (d.moved) { setPanning(false); pan.onCommit(d.latest); return }
    if (e.type !== 'pointerup' || d.strayed) return
    const i = indexUnder(e)
    if (i === null) return
    const side = pastEnd(i)
    setNotice(side ? { side, held: false } : null)
    const day = dateAt(i)
    if (day !== mark && onPickDay(day)) picked.current = day
  }

  // The days in view that can be picked, first and last (a rail on the axis shows them when some cannot), and
  // the notice shown on trying to pass one of those ends: 'max' | 'min'. While the handle is held past it, the
  // notice stays; after letting go, or after a tap, it goes by itself
  const pickable = Array.from({ length: NT }, (_, i) => i).filter(i => canPick(dateAt(i)))
  const first = pickable.length ? pickable[0] : null
  const lastPick = pickable.length ? pickable[pickable.length - 1] : null
  const railed = first !== null && (first > 0 || lastPick < NT - 1)
  const [notice, setNotice] = useState(null) // { side, held }
  useEffect(() => {
    if (!notice || notice.held) return undefined
    const id = setTimeout(() => setNotice(null), NOTICE_MS)
    return () => clearTimeout(id)
  }, [notice])
  const pastEnd = i => (first === null ? null : i > lastPick ? 'max' : i < first ? 'min' : null)

  // Dragging the marker's handle: the chart stays and the marker goes to the day under the pointer, no
  // further than the days that can be picked. The date is written on release
  const scrubbing = useRef(false)

  function grab(e) {
    if (e.button > 0) return
    scrubbing.current = true
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch (_e) { /* not essential */ }
  }

  function slide(e) {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!scrubbing.current || !rect) return
    if (first === null) return
    const under = Math.floor((e.clientX - rect.left - LEFT) / step)
    const side = pastEnd(under)
    setNotice(side ? { side, held: true } : null)
    const i = Math.min(lastPick, Math.max(first, under))
    if (!canPick(dateAt(i))) return
    setScrub(dateAt(i))
    setHover(i)
  }

  function drop(e) {
    if (!scrubbing.current) return
    scrubbing.current = false
    setNotice(n => (n && e.type === 'pointerup' ? { side: n.side, held: false } : null))
    const day = scrub
    setScrub(null)
    if (e.type !== 'pointerup' || !day || day === mark) { if (e.type !== 'pointerup') setHover(null); return }
    if (onPickDay(day)) picked.current = day
  }

  function indexUnder(e) {
    const rect = svgRef.current?.getBoundingClientRect()
    return rect ? indexAt(e.clientX - rect.left, LEFT, step, NT) : null
  }

  function pick(e) {
    setHover(indexUnder(e))
  }

  const series = useMemo(() => ({
    score: days.map(d => d.v2?.score ?? null),
    avg: days.map(d => d.climate?.temp_avg_c ?? null),
    soil: days.map(d => d.climate?.soil_temp_c ?? null),
    hum: days.map(d => d.climate?.humidity_pct ?? null),
    wind: days.map(d => d.climate?.wind_kmh ?? null),
    acc: days.map(d => d.acc ?? null),
  }), [days])

  // The two runs of days ahead, each joined to the day before it so the dashed line starts where
  // the solid one ends: the days with forecast, then the estimate without it.
  const fcRuns = useMemo(() => {
    const last = days[N - 1]?.v2?.score ?? null
    const fcN = ahead.filter(f => f.basis === 'forecast').length
    const fc = Array(NT).fill(null), es = Array(NT).fill(null)
    const join = N - 1 + fcN
    if (F && fcN) { fc[N - 1] = last; ahead.slice(0, fcN).forEach((f, i) => { fc[N + i] = f.score }) }
    if (F && fcN < F) {
      es[join] = fcN ? ahead[fcN - 1].score : last
      ahead.slice(fcN).forEach((f, i) => { es[N + fcN + i] = f.score })
    }
    return { fc, es, fcN }
  }, [days, ahead, N, NT, F])

  // The weather ahead as series of the plot's length, each joined to the last real day so that the dashed
  // line starts where the solid one ends; null where there is no forecast
  const aheadRun = (key, real) => {
    const run = Array(NT).fill(null)
    if (!F || !ahead.some(f => f.weather)) return run
    run[N - 1] = real[N - 1]
    ahead.forEach((f, i) => { run[N + i] = f.weather ? (key === 'acc' ? f.acc : f.weather[key]) ?? null : null })
    return run
  }
  const aheadArea = (() => {
    const pts = [[N - 1, days[N - 1]?.climate], ...ahead.map((f, i) => [N + i, f.weather])].filter(([, w]) => w)
    if (pts.length < 2) return ''
    const top = pts.map(([i, w]) => [cx(i), y(w.temp_max_c)])
    const bottom = pts.map(([i, w]) => [cx(i), y(w.temp_min_c)]).reverse()
    return `${smoothPoints(top)}${smoothPoints(bottom, false)}Z`
  })()

  // Band between each day's maximum and minimum
  const area = useMemo(() => {
    const pts = days.map((d, i) => (d.climate ? [cx(i), d.climate] : null)).filter(Boolean)
    if (pts.length < 2) return ''
    // Maximum edge left to right, minimum edge right to left, both smooth (same curve as the lines)
    const top = pts.map(([x, c]) => [x, y(c.temp_max_c)])
    const bottom = pts.map(([x, c]) => [x, y(c.temp_min_c)]).reverse()
    return `${smoothPoints(top)}${smoothPoints(bottom, false)}Z`
  }, [days, step, g]) // eslint-disable-line react-hooks/exhaustive-deps

  const bars = (key, max, color) => days.map((d, i) => {
    const v = d.climate?.[key]
    if (!(v > 0)) return null
    const top = y(v)
    const cut = v > max
    return (
      <g key={d.date}>
        <rect x={cx(i) - bw / 2} y={top} width={bw} height={Math.max(1.5, BOTTOM - top)} fill={color} fillOpacity="0.85" rx="1" />
        {cut && <path d={`M${cx(i) - bw / 2 - 2},${TOP + 8} l${bw + 4},-4`} style={stroke(CREAM, 2)} />}
      </g>
    )
  })

  // The events the plot has room for, each at the middle of its days
  const placed = layers.events ? vm.events.flatMap(e => {
    const a = days.findIndex(d => d.date >= e.start)
    let b = -1
    days.forEach((d, i) => { if (d.date <= e.end) b = i })
    return a < 0 || b < a ? [] : [{ e, a, b, mid: Math.round((a + b) / 2) }]
  }) : []
  const evMarks = placed.map(({ e, a, b, mid }) => {
    const color = e.type === 'trigger' ? GOOD : WARN
    return (
      <g key={`${e.type}-${e.start}-${e.n}`}>
        {e.type === 'brake_dry' && <rect x={LEFT + step * a} y={TOP} width={step * (b - a + 1)} height={BOTTOM - TOP} fill={WARN} fillOpacity="0.12" />}
        <line x1={cx(mid)} x2={cx(mid)} y1={24} y2={BOTTOM} style={stroke(CREAM, 1, '2 3', 0.3)} />
        <circle cx={cx(mid)} cy={14} r={9} fill={color} stroke="var(--color-white)" strokeWidth="1.5" />
        <text x={cx(mid)} y={18} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--color-white)">{e.n}</text>
      </g>
    )
  })

  // Highest accumulated rain in the window on screen: the fill and the line take the map's rain colours up to this peak,
  // so they follow the window when the timeline moves
  const accPeak = Math.max(0, ...series.acc.filter(v => v != null))
  // Same idea for humidity and wind: the fill goes from transparent at the X axis to full colour at
  // the highest value of the window
  const peakOf = values => Math.max(0, ...values.filter(v => v != null))
  const humPeak = peakOf(series.hum), windPeak = peakOf(series.wind)
  // The accumulated line wears the map's rain colours (see the gradient `l`); plain blue when there is nothing to paint
  const accLine = accPeak > 0 ? `url(#${gid}l)` : ACC_BLUE
  const fadeDefs = (id, color, peak) => peak > 0 && (
    <defs>
      <linearGradient id={`${gid}${id}`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={BOTTOM} y2={y(peak)}>
        <stop offset="0" stopColor={color} stopOpacity="0" />
        <stop offset="1" stopColor={color} stopOpacity="1" />
      </linearGradient>
    </defs>
  )
  const fadeLine = (id, values, color, peak) => (
    <g>
      {peak > 0 && <path d={smoothArea(values, cx, y, BOTTOM)} fill={`url(#${gid}${id})`} />}
      <path d={smoothPath(values, cx, y)} style={stroke(color, 2.4)} />
    </g>
  )

  const hovered = hover != null && hover < N ? days[hover] : null
  const hoveredAhead = hover != null && hover >= N ? ahead[hover - N] : null
  const tipLeft = hover != null && cx(hover) > width * 0.6

  // select-none: dragging the chart must not select the tooltip's or the axes' text
  return (
    <div className="relative select-none">
      <svg
        ref={svgRef}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${t[TAB_KEY[tab]]}: ${formatDay(days[0].date, lang)} – ${formatDay(dateAt(NT - 1), lang)}`}
        className="block max-w-full touch-pan-y"
      >
        {tab === 'hum' && fadeDefs('h', ACC_BLUE, humPeak)}
        {tab === 'wind' && fadeDefs('w', WIND_LINE, windPeak)}
        {tab === 'rain' && layers.acc && yAcc && accPeak > 0 && (
          <defs>
            {/* The map's 21-day rain scale (the accumulated rain is that of 21 days), opaque: the colour at a height is the colour the map gives that many mm.
                Blue below its 40 mm mark (the scale's light blue reads white on the dark card). The line wears it, the fill too at a low opacity (as the score's) */}
            <linearGradient id={`${gid}l`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={yAcc(0)} y2={yAcc(accPeak)}>
              {[0, ...RAIN_SCALES['21d'].marks.filter(m => m < accPeak), accPeak].map(mm => {
                const [r, g, b] = rainRgba(Math.max(mm, RAIN_SCALES['21d'].marks[2]), RAIN_SCALES['21d'].marks)
                return <stop key={mm} offset={(mm / accPeak).toFixed(4)} stopColor={`rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`} />
              })}
            </linearGradient>
          </defs>
        )}
        {tab === 'temp' && (
          <defs>
            {/* userSpaceOnUse: the colour belongs to the temperature on the axis, not to the band's own height */}
            <linearGradient id={`${gid}t`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={y(g.lo)} y2={y(g.hi)}>
              {[g.lo, ...TEMP_COLORS.map(([v]) => v).filter(v => v > g.lo && v < g.hi), g.hi].map(v => (
                <stop key={v} offset={((v - g.lo) / (g.hi - g.lo)).toFixed(4)} stopColor={tempColor(v)} />
              ))}
            </linearGradient>
          </defs>
        )}
        {tab === 'score' && (
          <defs>
            {/* Vertical: the colour belongs to the score on the axis (red low, green high), the stops
                at the middle of each band so each band reads as its own colour */}
            <linearGradient id={`${gid}s`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={y(0)} y2={y(100)}>
              {SCORE_STOPS.map(([score, key]) => (
                <stop key={score} offset={score / 100} style={{ stopColor: `var(--ui-score-${key}-bar)` }} />
              ))}
            </linearGradient>
          </defs>
        )}
        {tab === 'score' && SCORE_BANDS.map((b, i, all) => {
          const hi = i === 0 ? 100 : all[i - 1].min, lo = b.min
          return (
            <g key={b.key}>
              <rect x={LEFT} y={y(hi)} width={plotW} height={y(lo) - y(hi)} style={{ fill: `var(--ui-score-${b.key}-bar)` }} fillOpacity="0.1" />
              <text x={compact ? LEFT + plotW - 8 : LEFT + 8} y={y(hi) + 14} textAnchor={compact ? 'end' : 'start'} fontSize="10.5" fontWeight="600" letterSpacing="0.4" style={{ fill: `var(--ui-score-${b.key}-text)` }}>{t[b.obsKey]}</text>
            </g>
          )
        })}
        {tab === 'temp' && range && (
          <g>
            <rect x={LEFT} y={y(range.max)} width={plotW} height={y(range.min) - y(range.max)} fill={RANGE_RED} fillOpacity="0.05" />
            <line x1={LEFT} x2={LEFT + plotW} y1={y(range.max)} y2={y(range.max)} style={stroke(RANGE_RED, 2, '1 6')} />
            <line x1={LEFT} x2={LEFT + plotW} y1={y(range.min)} y2={y(range.min)} style={stroke(RANGE_RED, 2, '1 6')} />
            {range.opt != null && <line x1={LEFT} x2={LEFT + plotW} y1={y(range.opt)} y2={y(range.opt)} style={stroke(RANGE_RED, 1.2, '1 6', 0.55)} />}
          </g>
        )}
        {tab === 'hum' && (
          <g>
            <rect x={LEFT} y={y(90)} width={plotW} height={y(70) - y(90)} fill={GOOD} fillOpacity="0.1" />
            {g.lo <= 55 && <line x1={LEFT} x2={LEFT + plotW} y1={y(55)} y2={y(55)} style={stroke(WARN, 1.2, '6 4', 0.8)} />}
          </g>
        )}
        {tab === 'rain' && yAcc && <rect x={LEFT} y={yAcc(120)} width={plotW} height={yAcc(60) - yAcc(120)} fill={GOOD} fillOpacity="0.1" />}

        {gridValues.map(v => (
          <g key={v}>
            <line x1={LEFT} x2={LEFT + plotW} y1={y(v)} y2={y(v)} style={stroke(CREAM, 1, undefined, v === 0 && g.lo < 0 ? 0.45 : 0.12)} />
            {compact ? (
              // Inside the plot: under its line on the score tab (where the band names used to be), over it elsewhere or at the bottom
              <text x={LEFT + 8} y={tab === 'score' && y(v) + 14 <= BOTTOM - 4 ? y(v) + 14 : y(v) - 4} fontSize="11" style={{ fill: CREAM, fillOpacity: 0.6 }}>{v}{unit}</text>
            ) : (
              <text x={LEFT - 6} y={y(v) + 4} textAnchor="end" fontSize="11" style={{ fill: CREAM, fillOpacity: 0.6 }}>{v}{unit}</text>
            )}
          </g>
        ))}
        {rightAxis && ticks(0, g.accMax, 60).map(v => (
          <text key={v} x={LEFT + plotW + 6} y={yAcc(v) + 4} fontSize="11" style={{ fill: CREAM, fillOpacity: 0.6 }}>{v}</text>
        ))}
        {xLabels.map(i => (
          // Without the gutter the first and last labels could be cut: they lean inwards at the edges
          <text key={i} x={cx(i)} y={BOTTOM + 17} textAnchor={compact && cx(i) < 24 ? 'start' : compact && cx(i) > width - 24 ? 'end' : 'middle'} fontSize="11" style={{ fill: CREAM, fillOpacity: 0.6 }}>{formatDay(dateAt(i), lang)}</text>
        ))}

        {tab === 'rain' && layers.acc && yAcc && accPeak > 0 && (
          <path d={smoothArea(series.acc, cx, yAcc, BOTTOM)} fill={`url(#${gid}l)`} fillOpacity="0.32" />
        )}
        {tab === 'rain' && bars('precipitation_mm', RAIN_MAX_MM, RAIN)}
        {tab === 'rain' && layers.acc && <path d={smoothPath(series.acc, cx, yAcc)} style={stroke(accLine, 2.4)} />}

        {tab === 'temp' && (
          <g>
            <path d={area} fill={`url(#${gid}t)`} fillOpacity={TEMP_BAND_OPACITY} />
            <path d={smoothPath(series.soil, cx, y)} style={stroke(SOIL_DARK, 2.6, '6 3')} />
            <path d={smoothPath(series.avg, cx, y)} style={stroke(CREAM, 2.8)} />
          </g>
        )}
        {tab === 'hum' && fadeLine('h', series.hum, ACC_BLUE, humPeak)}
        {tab === 'wind' && fadeLine('w', series.wind, WIND_LINE, windPeak)}
        {F > 0 && (
          <g>
            <rect x={LEFT + step * N} y={TOP} width={step * F} height={BOTTOM - TOP} fill={CREAM} fillOpacity="0.035" />
            <line x1={LEFT + step * N} x2={LEFT + step * N} y1={TOP} y2={BOTTOM} style={stroke(CREAM, 1, '4 4', 0.5)} />
            {/* On a phone one line lower: the band name «Excelente» is now at the right of the top line */}
            <text x={LEFT + step * N + 8} y={compact ? TOP + 28 : TOP + 14} fontSize="11" fontWeight="600" style={{ fill: CREAM, fillOpacity: 0.7 }}>{t.obsChFutureLabel}</text>
            {tab === 'score' && fcRuns.fcN > 0 && <path d={smoothPath(fcRuns.fc, cx, y)} style={stroke(`url(#${gid}s)`, 3, '2 6')} />}
            {tab === 'score' && fcRuns.fcN < F && <path d={smoothPath(fcRuns.es, cx, y)} style={stroke(`url(#${gid}s)`, 3, '2 6', 0.5)} />}
            {/* The forecast of the weather tabs: dotted lines, and bars and a band that are only outlined or faint */}
            {tab === 'rain' && ahead.map((f, i) => {
              const v = f.weather?.precipitation_mm
              if (!(v > 0)) return null
              return <rect key={f.date} data-testid="chart-forecast-bar" x={cx(N + i) - bw / 2} y={y(v)} width={bw} height={Math.max(1.5, BOTTOM - y(v))} rx="1" fill={RAIN} fillOpacity="0.3" stroke={RAIN} strokeWidth="1.2" strokeDasharray="3 2" />
            })}
            {tab === 'rain' && layers.acc && <path d={smoothPath(aheadRun('acc', series.acc), cx, yAcc)} style={stroke(accLine, 2.6, '2 6')} />}
            {tab === 'temp' && aheadArea && <path d={aheadArea} fill={`url(#${gid}t)`} fillOpacity={TEMP_BAND_OPACITY / 2} />}
            {tab === 'temp' && <path d={smoothPath(aheadRun('temp_avg_c', series.avg), cx, y)} style={stroke(CREAM, 2.8, '2 6')} />}
            {tab === 'hum' && <path data-testid="chart-forecast-line" d={smoothPath(aheadRun('humidity_pct', series.hum), cx, y)} style={stroke(ACC_BLUE, 2.6, '2 6')} />}
            {tab === 'wind' && <path data-testid="chart-forecast-line" d={smoothPath(aheadRun('wind_kmh', series.wind), cx, y)} style={stroke(WIND_LINE, 2.6, '2 6')} />}
          </g>
        )}
        {tab === 'score' && (
          <g>
            <path d={smoothArea(series.score, cx, y, BOTTOM)} fill={`url(#${gid}s)`} fillOpacity="0.32" />
            <path d={smoothPath(series.score, cx, y)} style={stroke(`url(#${gid}s)`, 3)} />
          </g>
        )}
        {strip && days.map((d, i) => d.v2?.limiting_factor && (
          <rect key={d.date} x={LEFT + step * i + 0.5} y={BOTTOM + 26} width={Math.max(1, step - 1)} height={12} fill={LIMIT_COLOR[d.v2.limiting_factor] ?? WIND} />
        ))}

        {evMarks}
        {/* The rail: solid over the days that can be picked, dotted over the rest, with a stop at each end */}
        {railed && (
          <g data-testid="chart-pick-rail" data-from={dateAt(first)} data-to={dateAt(lastPick)}>
            {first > 0 && <line x1={LEFT} x2={cx(first)} y1={BOTTOM} y2={BOTTOM} style={stroke(CREAM, 2, '2 4', 0.6)} />}
            {lastPick < NT - 1 && <line x1={cx(lastPick)} x2={LEFT + plotW} y1={BOTTOM} y2={BOTTOM} style={stroke(CREAM, 2, '2 4', 0.6)} />}
            <line x1={first > 0 ? cx(first) : LEFT} x2={lastPick < NT - 1 ? cx(lastPick) : LEFT + plotW} y1={BOTTOM} y2={BOTTOM} style={stroke(MARK, 4)} />
            {first > 0 && <rect x={cx(first) - 1.5} y={BOTTOM - 8} width={3} height={16} rx={1.5} style={{ fill: MARK }} />}
            {lastPick < NT - 1 && <rect x={cx(lastPick) - 1.5} y={BOTTOM - 8} width={3} height={16} rx={1.5} style={{ fill: MARK }} />}
          </g>
        )}
        {notice && reach && first !== null && (
          <line x1={cx(notice.side === 'max' ? lastPick : first)} x2={cx(notice.side === 'max' ? lastPick : first)} y1={TOP} y2={BOTTOM} style={stroke(CREAM, 1.5, '3 3', 0.85)} />
        )}
        {at >= 0 && (
          <g data-testid="chart-date-mark" data-day={shownMark}>
            <line x1={cx(at)} x2={cx(at)} y1={TOP - 6} y2={BOTTOM} style={stroke(MARK, 2.5)} />
            {markScore !== null && <circle cx={cx(at)} cy={y(markScore)} r={4.5} style={{ fill: `var(--ui-score-${getScoreBand(markScore).key}-bar)`, stroke: CREAM, strokeWidth: 2 }} />}
            <circle cx={cx(at)} cy={BOTTOM} r={7} style={{ fill: MARK, stroke: CREAM, strokeWidth: 2 }} />
            <rect x={markX - markW / 2} y={BOTTOM + 8} width={markW} height={17} rx={8.5} style={{ fill: 'var(--nav-active)' }} />
            <text x={markX} y={BOTTOM + 20.5} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--color-white)">{markText}</text>
          </g>
        )}
        {(hovered || hoveredAhead) && <line x1={cx(hover)} x2={cx(hover)} y1={TOP} y2={BOTTOM} style={stroke(CREAM, 1, '3 3', 0.6)} />}
        <rect
          x={LEFT} y={TOP - 6} width={plotW} height={BOTTOM - TOP + 6} fill="transparent"
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          // Only a mouse leaves: a finger «leaves» as it lifts, and the day's box must stay
          onPointerLeave={e => { if (!panRef.current && e.pointerType === 'mouse') setHover(null) }}
          style={{ cursor: pan ? (panning ? 'grabbing' : 'grab') : undefined }}
        />
      </svg>
      {/* Low in the plot: the day's box takes the top */}
      <div role="status" aria-live="polite">
        {notice && reach && first !== null && (() => {
          const max = notice.side === 'max'
          const x = cx(max ? lastPick : first)
          const left = x > width * 0.5
          return (
            <div
              data-testid="chart-pick-notice"
              className="absolute z-20 pointer-events-none w-max max-w-[260px] rounded-lg px-2.5 py-1.5 text-xs bg-modal/95 backdrop-blur-sm border border-cream/20 text-cream shadow-lg"
              // Beside the limit's line, and never past the plot's edges on a narrow one
              style={{ top: BOTTOM - 62, [left ? 'right' : 'left']: Math.max(0, Math.min(left ? width - x + 10 : x + 10, width - NOTICE_PX)) }}
            >
              <p className="font-semibold">{fill(max ? t.obsChPickMax : t.obsChPickMin, { date: max ? reach.latest : reach.floor }, lang)}</p>
              <p className="text-cream/70">{!max ? t.obsChPickOldest : reach.latest === addDays(reach.today, 7) ? t.obsChPickWeek : t.obsChPickForecast}</p>
            </div>
          )
        })()}
      </div>
      {/* The numbered circles are buttons: a box over each, wider than the circle for a finger */}
      {placed.map(({ e, mid }) => {
        const text = eventText(e, t, lang)
        if (!text) return null
        return (
          <button
            key={`${e.type}-${e.start}-${e.n}`}
            type="button"
            data-testid="chart-event"
            aria-label={`${e.n}. ${text.kind}, ${text.date}: ${text.what}`}
            className="absolute w-[28px] h-[26px] rounded-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-cream"
            style={{ left: cx(mid) - 14, top: 1 }}
            onClick={() => { setOver(null); onEvent(e.n) }}
            onPointerEnter={ev => { if (ev.pointerType === 'mouse') setOver({ n: e.n, x: cx(mid), ...text }) }}
            onPointerLeave={() => setOver(null)}
            onFocus={ev => { if (ev.currentTarget.matches(':focus-visible')) setOver({ n: e.n, x: cx(mid), ...text }) }}
            onBlur={() => setOver(null)}
          />
        )
      })}
      {over && (
        <div
          aria-hidden="true"
          data-testid="chart-event-tip"
          className="absolute z-20 pointer-events-none w-max max-w-[240px] rounded-lg px-2.5 py-1.5 text-xs bg-modal/95 backdrop-blur-sm border border-cream/20 text-cream shadow-lg"
          style={{ top: 30, [over.x > width * 0.6 ? 'right' : 'left']: over.x > width * 0.6 ? Math.max(0, width - over.x - 14) : Math.max(0, over.x - 14) }}
        >
          <p className="text-[11px] uppercase tracking-wide text-cream/70">{over.n}. {over.kind}</p>
          <p className="font-semibold">{over.what}</p>
        </div>
      )}
      {/* The handle's touch area: a box of its own, as `touch-action` is not honoured inside an SVG everywhere */}
      {at >= 0 && (
        <div
          aria-hidden="true"
          data-testid="chart-mark-handle"
          className="absolute w-[44px] h-[44px] touch-none cursor-ew-resize"
          style={{ left: cx(at) - 22, top: BOTTOM - 22 }}
          onPointerDown={grab} onPointerMove={slide} onPointerUp={drop} onPointerCancel={drop}
        />
      )}
      {hoveredAhead && tab !== 'score' && (
        <div
          role="status"
          data-testid="chart-tip"
          className="absolute z-10 pointer-events-none rounded-lg px-2.5 py-1.5 text-xs bg-modal/95 backdrop-blur-sm border border-cream/20 text-cream shadow-lg"
          style={{ top: TOP, [tipLeft ? 'right' : 'left']: tipLeft ? width - cx(hover) + 10 : cx(hover) + 10 }}
        >
          <p className="font-medium mb-0.5">{formatDay(hoveredAhead.date, lang)}</p>
          {hoveredAhead.weather && <p className="text-cream/70">{t.obsChBasisForecast}</p>}
          {tipLines(tab, { climate: hoveredAhead.weather, acc: hoveredAhead.acc }, t, lang)
            // The forecast has no soil temperature
            .filter(([label]) => label !== t.obsChSoil)
            .map(([label, value]) => (
              <p key={label} className="flex justify-between gap-3"><span className="text-cream/70">{label}</span><span>{value}</span></p>
            ))}
        </div>
      )}
      {hoveredAhead && tab === 'score' && (
        <div
          role="status"
          data-testid="chart-tip"
          className="absolute z-10 pointer-events-none rounded-lg px-2.5 py-1.5 text-xs bg-modal/95 backdrop-blur-sm border border-cream/20 text-cream shadow-lg"
          style={{ top: TOP, [tipLeft ? 'right' : 'left']: tipLeft ? width - cx(hover) + 10 : cx(hover) + 10 }}
        >
          <p className="font-medium mb-0.5">{formatDay(hoveredAhead.date, lang)}</p>
          <p className="mb-1"><ScorePill score={hoveredAhead.score} /></p>
          {futureTipLines(hoveredAhead, t, lang).map(([label, value]) => (
            <p key={label} className="flex justify-between gap-3"><span className="text-cream/70">{label}</span><span>{value}</span></p>
          ))}
        </div>
      )}
      {hovered && (
        <div
          role="status"
          data-testid="chart-tip"
          className="absolute z-10 pointer-events-none rounded-lg px-2.5 py-1.5 text-xs bg-modal/95 backdrop-blur-sm border border-cream/20 text-cream shadow-lg"
          style={{ top: TOP, [tipLeft ? 'right' : 'left']: tipLeft ? width - cx(hover) + 10 : cx(hover) + 10 }}
        >
          <p className="font-medium mb-0.5">{formatDay(hovered.date, lang)}</p>
          {tab === 'score' && hovered.v2 && (
            <p className="mb-1"><ScorePill score={hovered.v2.score} /></p>
          )}
          {tipLines(tab, hovered, t, lang).map(([label, value]) => (
            <p key={label} className="flex justify-between gap-3"><span className="text-cream/70">{label}</span><span>{value}</span></p>
          ))}
        </div>
      )}
    </div>
  )
}

function Legend({ items }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-cream/70">
      {items.map(it => (
        <li key={it.label} className="flex items-center gap-2 leading-snug">
          <svg width="18" height="10" aria-hidden="true" className="shrink-0">
            {it.box
              ? (
            <>
              {it.tempGradient && (
                <defs>
                  <linearGradient id="obs-legend-temp" x1="0" x2="1" y1="0" y2="0">
                    {[0, 0.5, 1].map(o => <stop key={o} offset={o} stopColor={tempColor(5 + o * 25)} />)}
                  </linearGradient>
                </defs>
              )}
              <rect x="1" y="1" width="16" height="8" rx="2" fill={it.tempGradient ? 'url(#obs-legend-temp)' : it.color} fillOpacity={it.tempGradient ? TEMP_BAND_OPACITY + 0.2 : it.faint ? 0.3 : 0.85} />
            </>
          )
              : <line x1="1" x2="17" y1="5" y2="5" style={stroke(it.color, 2.4, it.dots ? '2 4' : it.dash ? '5 3' : undefined, it.opacity ?? 1)} />}
          </svg>
          {it.label}
        </li>
      ))}
    </ul>
  )
}

function DataTable({ days }) {
  const { t, lang } = useApp()
  const rows = days.map(d => tableRow(d, lang)).reverse()
  const tagText = { frost: t.obsChTagFrost, heat: t.obsChTagHeat, rain: t.obsChTagRain }
  return (
    <div data-testid="chart-table" className="max-h-[65vh] overflow-auto rounded-md border border-cream/15" tabIndex={0} aria-label={t.obsChTable}>
      <table className="w-full text-xs text-cream/80 border-collapse">
        <thead className="sticky top-0 z-20">
          {/* The day column stays put when the table scrolls sideways (phone): its cells are opaque */}
          <tr className="text-left text-[var(--table-head-text)]">
            {[t.obsChColDay, t.obsChScore, t.obsChColRain, t.obsChColMax, t.obsChColMin, t.obsChColSoil, t.obsChColHum, t.obsChColWind, ''].map((h, i) => <th key={i} scope="col" className={`px-2 py-2.5 font-bold whitespace-nowrap bg-[var(--table-head)] ${i === 0 ? 'sticky left-0 z-10' : ''}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.date} className="bg-[var(--modal-surface)] even:bg-[color-mix(in_srgb,var(--color-cream)_6%,var(--modal-surface))]">
              <th scope="row" className="sticky left-0 bg-inherit px-2 py-2 font-medium whitespace-nowrap text-left">{r.day}</th>
              <td className="px-2 py-2 font-semibold">{r.score != null ? <ScorePill score={r.score} size="sm" /> : '–'}</td>
              <td className="px-2 py-2">{fmt(r.rain, lang)}</td>
              <td className="px-2 py-2">{fmt(r.max, lang)}</td>
              <td className="px-2 py-2">{fmt(r.min, lang)}</td>
              <td className="px-2 py-2">{fmt(r.soil, lang)}</td>
              <td className="px-2 py-2">{r.hum ?? '–'}</td>
              <td className="px-2 py-2">{r.wind ?? '–'}</td>
              <td className="px-2 py-2 whitespace-nowrap">{r.tag ? tagText[r.tag] : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * The weather chart of the observed point: Momento (the score), Lluvia, Temperatura, Humedad and
 * Viento over a window of days ending at the last day with data. Triggers and brakes are drawn as
 * numbered circles with the same numbers as the list at the foot of its card. `vm` is prepareSeries().
 */
export function WeatherChart({ vm, timeline, speciesName, range, future = [], tail = [], mark = null, canPick, reach = null, onPickDay }) {
  const { t } = useApp()
  // A new object on every tap, so that the same circle asks again after the list is folded
  const [askedEvent, setAskedEvent] = useState(null)
  const uid = useId()
  // On a phone the card keeps the page's side margin like the others, but its padding is smaller and the plot itself runs out into that padding (almost to the card's edges), so it is as wide as it can be,
  // and the tabs are a selector. The timeline is the desktop's
  const phone = useIsPhone()
  const [tab, setTab] = useState('score')
  const [layers, setLayers] = useState({ events: true, limit: false, acc: true })
  const [showTable, setShowTable] = useState(false)
  const boxRef = useRef(null)
  const width = useWidth(boxRef)
  const pan = timeline ? { win: timeline.win, bounds: timeline.bounds, onDraft: timeline.onDraft, onCommit: timeline.onCommit } : null
  const toggle = key => setLayers(l => ({ ...l, [key]: !l[key] }))

  const available = { score: ['events', 'limit'], rain: ['events', 'acc'], temp: ['events'], hum: ['events'], wind: [] }[tab]
  const LAYER_LABEL = { events: t.obsChLayerEvents, limit: t.obsChLayerLimit, acc: t.obsChLayerAcc }
  const title = tab === 'score' && speciesName ? t.obsSpFor.replace('{name}', speciesName) : t[`obsChTitle_${tab}`]

  const fcDays = future.filter(f => f.basis === 'forecast').length
  const futureNote = future.length
    ? (fcDays ? t.obsChFutureNote.replace('{n}', future.length).replace('{fc}', fcDays) : t.obsChFutureNoteNone.replace('{n}', future.length))
    : ''

  const showEventKinds = layers.events && available.includes('events') && vm.events.length > 0

  return (
    <article aria-labelledby={`${uid}-h`} className={`glass obs-card rounded-2xl space-y-4 min-w-0 ${phone ? 'p-4' : 'p-[22px]'}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 id={`${uid}-h`} className="font-display text-[27px] leading-tight text-cream">{t.obsChTitle}</h3>
        {/* The same series as a table: another way of seeing the chart, so it sits with its title (the label is only the icon on a phone) */}
        {vm.hasData && (
          <button
            type="button"
            onClick={() => setShowTable(true)}
            aria-haspopup="dialog"
            aria-label={t.obsChShowTable}
            title={t.obsChShowTable}
            data-testid="chart-table-open"
            className="inline-flex items-center gap-2 px-2.5 sm:px-3.5 rounded-lg min-h-[44px] bg-[var(--btn-on-card)] hover:bg-[var(--btn-on-card-hover)] text-cream transition-colors text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-cream/50"
          >
            <Table2 size={16} aria-hidden="true" />
            <span className="hidden sm:inline">{t.obsChShowTable}</span>
          </button>
        )}
      </div>

      {phone ? (
        <div>
          <label htmlFor={`${uid}-tab`} className="sr-only">{t.obsChTabsLabel}</label>
          <ObsSelect id={`${uid}-tab`} value={tab} onChange={e => setTab(e.target.value)} className="w-full">
            {TABS.map(id => <option key={id} value={id}>{t[TAB_KEY[id]]}</option>)}
          </ObsSelect>
        </div>
      ) : (
        <div className="overflow-x-auto max-w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&_button]:whitespace-nowrap [&>div]:w-max [[data-theme=light]_&>div]:!bg-[var(--ui-surface-input)]" role="group" aria-label={t.obsChTabsLabel}>
          <Tabs options={TABS.map(id => ({ id, label: t[TAB_KEY[id]] }))} selected={tab} onChange={setTab} size="md" />
        </div>
      )}

      <p className="text-[13px] text-cream/70 !mt-2">
        {title}
        {tab === 'score' && future.length > 0 && <span> · {futureNote}</span>}
      </p>

      <div className="space-y-3">
        <div ref={boxRef} className={phone ? '-mr-3 min-w-0' : 'w-full min-w-0'}>
          {vm.hasData ? (
            <Chart vm={vm} tab={tab} layers={layers} range={range} width={width} future={future} tail={tail} mark={mark} pan={pan} canPick={canPick} reach={reach} onPickDay={onPickDay} onEvent={n => setAskedEvent({ n })} compact={phone} />
          ) : (
            <p className="text-sm text-cream/70 py-8 text-center">{t.obsChNoDataWindow}</p>
          )}
        </div>

        {/* As wide as the plot above it, from its left edge to its right one */}
        <Timeline tab={tab} {...timeline} inset={{
          marginLeft: phone ? 0 : LEFT_DEFAULT,
          marginRight: (tab === 'rain' && layers.acc ? RIGHT_AXIS : RIGHT_DEFAULT) - (phone ? PHONE_BLEED : 0),
        }} />

        {vm.hasData && (
          <div className="border-t border-cream/10 pt-3 space-y-3">
            {available.length > 0 && (
              <fieldset className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <legend className="sr-only">{t.obsChShow}</legend>
                <span aria-hidden="true" className="text-[11px] uppercase tracking-[0.5px] font-medium text-cream/60">{t.obsChShow}</span>
                {available.map(k => (
                  <label key={k} className="flex items-center gap-2 text-[13px] text-cream/80 cursor-pointer leading-snug">
                    <input type="checkbox" checked={layers[k]} onChange={() => toggle(k)} className="obs-chk" />
                    {LAYER_LABEL[k]}
                  </label>
                ))}
              </fieldset>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              <Legend items={legendFor(tab, layers, !!range, t, future)} />
              {tab === 'score' && layers.limit && (
                <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-cream/70" aria-label={t.obsChLimits}>
                  {Object.entries(LIMIT_COLOR).map(([k, c]) => (
                    <li key={k} className="flex items-center gap-2"><span aria-hidden="true" className="inline-block w-3 h-3 rounded-sm shrink-0" style={{ background: c }} />{t[LIMIT_NAME[k]]}</li>
                  ))}
                </ul>
              )}
              {showEventKinds && (
                <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-cream/70" aria-hidden="true">
                  <li className="flex items-center gap-2"><span className="inline-block w-3 h-3 rounded-full shrink-0" style={{ background: GOOD }} />{t.obsChKindTrigger}</li>
                  <li className="flex items-center gap-2"><span className="inline-block w-3 h-3 rounded-full shrink-0" style={{ background: WARN }} />{t.obsChKindBrake}</li>
                </ul>
              )}
            </div>
          </div>
        )}
        {/* The numbered events of the circles, behind a button so a window with few of them leaves no empty card */}
        {vm.hasData && <EventsList vm={vm} asked={askedEvent} />}
      </div>

      {showTable && (
        <ObsModal title={t.obsChTable} wide onClose={() => setShowTable(false)}>
          <DataTable days={vm.days} />
        </ObsModal>
      )}
    </article>
  )
}
