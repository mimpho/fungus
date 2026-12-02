import { useMemo, useRef } from 'react'
import { useApp } from '../../contexts/AppContext'
import { getScoreBand } from '../../lib/scoreBands'
import { fill, formatDay } from '../../lib/thermometer'
import { addDays } from '../../lib/layerDays'
import {
  centreOn, dayWithYear, dragWindow, keyWindow, minLength, monthMarks, monthName, weeklyBars,
} from '../../lib/timeline'

// Literal colours, like the chart: the bars are drawn from numbers and look the same in both themes.
const BAR_COLOR = { rain: 'var(--chart-rain)', temp: 'var(--chart-air)', hum: 'var(--chart-rain)', wind: 'var(--chart-wind)' }
const TAB_LABEL = { score: 'obsTlScore', rain: 'obsTlRain', temp: 'obsTlTemp', hum: 'obsTlHum', wind: 'obsTlWind' }
const EDGE_PX = 20   // how close to an edge a press grabs it instead of moving the window
const BAR_AREA = 62  // px of the tallest bar

const pct = (i, length) => `${((i / length) * 100).toFixed(3)}%`

/**
 * The strip under the chart: the whole series of the point as weekly bars (of what the active
 * tab shows) with a frame over the days the chart draws: the window and the ones after it (`after`:
 * { real, ahead }; the days ahead are past the strip's end), so that the chart's marker stays inside. Drag the window to move it, drag its edges to stretch it
 * (7–180 days), click outside to centre it there, or use the keyboard (see keyWindow). The
 * window follows the pointer live (`onDraft`) and is committed on release (`onCommit`).
 * `series` are the days of the whole answer, `win` = { a, b } the window shown and `bounds` what limits
 * it (see dragWindow). `isNow`: the zone is on «now», with nothing to go back to. `marker` is the place of the
 * zone's day when the window's end is not it (past the strip's end for a future one). `inset`: the side margins
 * that make the strip as wide as the chart's plot; the window's handles stick 14px out of it.
 */
export function Timeline({ series, win, bounds, tab, onDraft, onCommit, onToday, isNow, marker = null, after = { real: 0, ahead: 0 }, inset }) {
  const { t, lang } = useApp()
  const length = series.length
  const dragRef = useRef(null)
  const bars = useMemo(() => weeklyBars(series, tab), [series, tab])
  const marks = useMemo(() => monthMarks(series), [series])
  // The frame's last day on the strip; what is dragged is still the window, which ends `after.real` days before
  const end = Math.min(length - 1, win.b + after.real)
  const n = end - win.a + 1

  const from = series[win.a]?.date
  const to = series[end] && (after.ahead ? addDays(series[end].date, after.ahead) : series[end].date)
  const days = fill(t.obsChNDaysOption, { n }, lang) + (after.ahead ? ` + ${fill(t.obsTlAhead, { n: after.ahead }, lang)}` : '')
  // Of one year, it is written once
  const sameYear = from && to && from.slice(0, 4) === to.slice(0, 4)
  const dates = `${sameYear ? formatDay(from, lang) : dayWithYear(from, lang)} – ${dayWithYear(to, lang)}`
  const label = `${dates} · ${days}`
  const aria = fill(t.obsTlAria, { n: n + after.ahead, from: dayWithYear(from, lang), to: dayWithYear(to, lang) }, lang)

  const left = win.a / length * 100
  const right = (end + 1) / length * 100

  function position(e) {
    const r = e.currentTarget.getBoundingClientRect()
    return { px: e.clientX - r.left, width: r.width }
  }

  function down(e) {
    if (e.button !== undefined && e.button !== 0) return
    const { px, width } = position(e)
    const day = (px / width) * length
    const lpx = (left / 100) * width, rpx = (right / 100) * width
    let mode = 'move'
    let start = win
    if (Math.abs(px - lpx) <= EDGE_PX && px <= lpx + 8) mode = 'l'
    else if (Math.abs(px - rpx) <= EDGE_PX && px >= rpx - 8) mode = 'r'
    else if (px < lpx || px > rpx) {
      start = centreOn(win, day - after.real / 2, bounds)
      onDraft(start)
    }
    dragRef.current = { mode, x0: px, start, width, latest: start }
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch (_e) { /* not essential */ }
    e.currentTarget.focus({ preventScroll: true })
  }

  function move(e) {
    const drag = dragRef.current
    if (!drag) return
    const { px } = position(e)
    const delta = ((px - drag.x0) / drag.width) * length
    drag.latest = dragWindow(drag.start, drag.mode, delta, bounds)
    onDraft(drag.latest)
  }

  function up(e) {
    const drag = dragRef.current
    if (!drag) return
    dragRef.current = null
    // The draft being shown becomes the window of the page (and of the thermometer)
    onCommit(drag.latest)
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch (_e) { /* already released */ }
  }

  function key(e) {
    const next = keyWindow(win, e, bounds)
    if (!next) return
    e.preventDefault()
    onCommit(next)
  }

  return (
    <div className="space-y-1.5">
      <p className="text-xs text-cream/60">{t[TAB_LABEL[tab]]} · {t.obsTlHint}</p>

      <div
        role="slider"
        tabIndex={0}
        aria-label={aria}
        aria-valuemin={minLength(length) - 1}
        aria-valuemax={length - 1}
        aria-valuenow={win.b}
        aria-valuetext={label}
        data-testid="timeline"
        style={inset}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
        className="relative h-[104px] touch-none cursor-grab active:cursor-grabbing select-none outline-none focus-visible:ring-2 focus-visible:ring-cream/50 rounded-md"
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 bottom-[18px] rounded-md bg-cream/[0.08]" />
        {marks.map(m => (
          <span key={m.i} aria-hidden="true">
            <span className="absolute top-0 bottom-[18px] w-px bg-cream" style={{ left: pct(m.i, length), opacity: m.january ? 0.5 : 0.14 }} />
            <span
              className={`absolute bottom-0.5 text-[10.5px] whitespace-nowrap ${m.january ? 'text-cream font-semibold' : 'text-cream/60'}`}
              style={{ left: `calc(${pct(m.i, length)} + 4px)` }}
            >
              {monthName(m.month, lang)}{m.january ? ` ${m.year}` : ''}
            </span>
          </span>
        ))}
        {bars.map(b => {
          if (b.fraction === null) return null
          const inside = b.i0 + b.n > win.a && b.i0 <= end
          const color = tab === 'score' ? `var(--ui-score-${getScoreBand(b.value).key}-bar)` : BAR_COLOR[tab]
          return (
            <span
              key={b.i0}
              aria-hidden="true"
              className="absolute bottom-[18px] rounded-t-sm"
              style={{
                left: `calc(${pct(b.i0, length)} + 1px)`,
                width: `calc(${((b.n / length) * 100).toFixed(3)}% - 2px)`,
                height: `${Math.max(1.5, b.fraction * BAR_AREA).toFixed(1)}px`,
                background: color,
                opacity: inside ? 0.95 : 0.4,
              }}
            />
          )
        })}
        <span
          aria-hidden="true"
          className="absolute top-0 bottom-[18px] border-y-2 border-cream/80 bg-cream/[0.06] pointer-events-none"
          style={{ left: `${left}%`, width: `${right - left}%` }}
        />
        <span aria-hidden="true" className="absolute top-0 bottom-[18px] w-[18px] rounded-l-lg bg-cream/80 text-[color-mix(in_srgb,var(--color-bg-deep)_70%,var(--color-cream))] flex items-center justify-center pointer-events-none" style={{ left: `calc(${left}% - 14px)` }}><svg width="8" height="10" viewBox="0 0 8 10" aria-hidden="true"><path d="M7 0L0 5l7 5z" fill="currentColor" /></svg></span>
        <span aria-hidden="true" className="absolute top-0 bottom-[18px] w-[18px] rounded-r-lg bg-cream/80 text-[color-mix(in_srgb,var(--color-bg-deep)_70%,var(--color-cream))] flex items-center justify-center pointer-events-none" style={{ left: `calc(${right}% - 4px)` }}><svg width="8" height="10" viewBox="0 0 8 10" aria-hidden="true"><path d="M1 0l7 5-7 5z" fill="currentColor" /></svg></span>
        {marker !== null && (
          <span
            aria-hidden="true"
            data-testid="timeline-marker"
            className="absolute top-0 bottom-[14px] w-[2.5px] -translate-x-1/2 bg-coffee-light pointer-events-none"
            // Inside the strip with its dot (9px): a day past the strip's end stays at its right edge
            style={{ left: `clamp(4.5px, ${(((marker + 0.5) / length) * 100).toFixed(3)}%, calc(100% - 4.5px))` }}
          >
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[9px] h-[9px] rounded-full bg-coffee-light border-[1.5px] border-cream" />
          </span>
        )}
      </div>

      {/* The window's dates, under the strip, with «back to today» at the right: it comes and goes inside the
          row's own fixed height */}
      <div className="flex items-center justify-between gap-x-3 min-h-[1.625rem] text-xs">
        {/* On a phone the dates and the days take a line each */}
        <span data-testid="timeline-label" className="text-cream font-semibold">
          <span className="block sm:inline">{dates}</span>
          <span className="hidden sm:inline"> · </span>
          <span className="block sm:inline">{days}</span>
        </span>
        {!isNow && (
          <button
            type="button"
            onClick={onToday}
            className="shrink-0 px-2.5 py-0.5 rounded-lg bg-[var(--nav-active)] text-white text-xs font-medium hover:brightness-110 transition-all outline-none focus-visible:ring-2 focus-visible:ring-cream/50"
          >
            {t.obsTlToday}
          </button>
        )}
      </div>
    </div>
  )
}
