import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../../contexts/AppContext'
import { accumulate, futureDays, prepareSeries } from '../../lib/chartData'
import { commitOf, dayIndex, fitLength, markerDay, resolveWindow, sameWindow, windowEndingAt } from '../../lib/timeline'
import { isSelectable } from '../../lib/zoneDate'
import { todayIso } from '../../lib/layerDays'
import { ObservatoryNotice } from './ObservatoryNotice'
import { WeatherChart } from './WeatherChart'

function Skeleton() {
  return <div aria-hidden="true" className="glass obs-card rounded-2xl h-[28rem] animate-pulse" />
}

/**
 * The chart of the observed point (its events list is at the foot of its card). `series` is the request the
 * zone makes (one per species, with the whole series, MAX_API_DAYS days); the window over it is only a slice
 * of it, so moving the timeline asks for nothing. The zone's date (`zone`, see zoneDate.js; `limits` says
 * which days can be chosen) is marked on the chart. Unless the user puts the marker elsewhere, the window ends
 * on the date (on the last day with data, on «now» and on a future date).
 *
 * A click on a day, or dragging the marker's handle, makes that day the date and leaves the window where it
 * is. Dragging the chart or the timeline moves the window and the marker keeps its place in it, so the date is
 * the day that ends under it (see timeline.js). Where the marker was put lasts while the date is the chart's:
 * a date from another control, or a reload, brings the window back to it. While the window is being dragged the
 * chart follows the pointer (`draft`) and the page's date is only changed on release.
 * Every tab draws the same days: the window, the real ones that follow it and the ones ahead of the last
 * one with data, whose score comes from `calendar` and whose weather from `forecast` (where there is one).
 * `species` is the id being looked at (or null) and `range` its thermal range, drawn as a band on the
 * temperature tab.
 */
export function ChartSection({ series, zone, limits = null, speciesName, range, until, days, onWindow, calendar = null, forecast = null, children }) {
  const { t } = useApp()
  const all = series.status === 'ready' ? series.data.days ?? [] : null
  // Where the chart was left when it wrote a date: { from, for, end } — `end`, the window's last day, kept for
  // the date it wrote (`for`) and while the URL still says the one before (`from`)
  const [held, setHeld] = useState(null)
  const heldEnd = held && (until === held.for || until === held.from) ? held.end : null
  useEffect(() => {
    if (!held) return
    if (until === held.for) { if (held.from !== held.for) setHeld({ ...held, from: held.for }) } else if (until !== held.from) setHeld(null)
  }, [until, held])
  const committed = useMemo(() => {
    if (!all) return null
    const end = heldEnd ? all.findIndex(d => d.date === heldEnd) : -1
    return end >= 0 ? windowEndingAt(end, fitLength(days, all.length)) : resolveWindow(all, until, days)
  }, [all, until, days, heldEnd])
  const [draft, setDraft] = useState(null)
  const win = draft ?? committed
  const vm = useMemo(() => (all && win ? prepareSeries(series.data, win) : null), [all, win, series.data])

  // Changing the species asks again: keep showing the last chart (and keep its tab and layers)
  // dimmed until the new one arrives, instead of replacing it with a skeleton.
  const lastRef = useRef(null)
  if (vm) lastRef.current = { vm, all, win }
  const shown = vm ? { vm, all, win } : series.status === 'loading' ? lastRef.current : null

  // The draft stays until the URL has caught up with it: dropping it on release would show the
  // old window for a moment (a small jump) before the new one arrives.
  useEffect(() => { setDraft(null) }, [committed])

  // The marker: on the zone's day, or the last one with data on «now». `offset` is its place from the window's end
  const lastDay = shown?.all[shown.all.length - 1]?.date ?? null
  const zoneDay = zone.mode === 'now' ? lastDay : zone.date
  const base = committed ?? shown?.win ?? null
  const offset = shown && zoneDay && base ? dayIndex(shown.all, zoneDay) - base.b : 0
  const bounds = limits ? { floor: limits.floor, maxDate: limits.maxDate } : {}
  // While the window is dragged, the day under the marker, which is what the release will write
  // The marker never falls before the window: one shortened from its end takes it along to its first day
  const offsetIn = w => Math.max(offset, w.a - w.b)
  const mark = draft && shown && base && draft.b !== base.b ? markerDay(shown.all, draft, offsetIn(draft), bounds) : zoneDay

  function leave() {
    setHeld(null)
    setDraft(null)
    onWindow(null, days)
  }

  function commit(next) {
    if (next.toNow) { setHeld(null) }
    if (!shown || (sameWindow(next, committed) && !next.toNow)) { setDraft(null); return }
    const written = commitOf(shown.all, next, committed, { until, days }, { offset: offsetIn(next), ...bounds, today: todayIso() })
    if (written.until === until && written.days === days && next.b === committed.b) { setDraft(null); return }
    setDraft(next)
    if (!next.toNow) setHeld({ from: until, for: written.until, end: shown.all[next.b].date })
    onWindow(written.until, written.days)
  }

  // A day picked on the chart: the same days as everywhere else can be; today means «now». The window stays
  const canPick = iso => isSelectable(iso, limits, todayIso())
  // How far the days that can be picked go, for the chart's notice: the latest is today at least («now»)
  const reach = limits ? { floor: limits.floor, latest: limits.maxDate > todayIso() ? limits.maxDate : todayIso(), today: todayIso() } : null
  function pickDay(iso) {
    if (!shown || !canPick(iso)) return false
    const next = iso === todayIso() ? null : iso
    setHeld({ from: until, for: next, end: shown.all[shown.win.b].date })
    onWindow(next, days)
    return true
  }

  // The chart always has room for the days that follow the window, so that moving back does not
  // rescale it: those days are the real ones between the window and today, then the days ahead (as
  // many as there is room for). At the last day they are all ahead.
  const forecastDays = forecast?.status === 'ready' ? forecast.data.days ?? [] : null
  const { tail, future } = useMemo(() => {
    if (!shown || calendar?.status !== 'ready') return { tail: [], future: [] }
    const ahead = futureDays(calendar.data, shown.all[shown.all.length - 1]?.date)
    const real = Math.min(ahead.length, shown.all.length - 1 - shown.win.b)
    // The weather ahead, with the 21 days of rain counted on from the real ones
    const weather = new Map((forecastDays ?? []).map(d => [d.date, d]))
    const withWeather = ahead.map(f => ({ ...f, weather: weather.get(f.date) ?? null }))
    const acc = accumulate([...shown.all, ...withWeather.map(f => ({ climate: f.weather }))])
    return {
      tail: shown.all.slice(shown.win.b + 1, shown.win.b + 1 + real).map((d, i) => ({ ...d, acc: acc[shown.win.b + 1 + i] })),
      future: withWeather.map((f, i) => ({ ...f, acc: acc[shown.all.length + i] })).slice(0, ahead.length - real),
    }
  }, [shown, calendar?.status, calendar?.data, forecastDays])

  // How far back the window's end can go: until the marker is on the oldest day that can be chosen
  const floorDay = shown && limits ? Math.max(0, shown.all.findIndex(d => d.date >= limits.floor)) : 0
  const floorIndex = Math.max(0, floorDay - Math.min(0, offset))
  const timeline = shown && {
    series: shown.all,
    win: shown.win,
    bounds: { length: shown.all.length, days, floor: floorIndex, keep: zoneDay ? dayIndex(shown.all, zoneDay) : null },
    // What the chart draws after the window: real days (on the strip) and days past the last one with data
    after: { real: tail.length, ahead: future.length },
    onDraft: setDraft,
    onCommit: commit,
    onToday: leave,
    // Something to go back from: another date, or a window that «now» does not put there
    isNow: zone.mode === 'now' && (!shown || shown.win.b === shown.all.length - 1),
    // The timeline marks the day only where the right edge of what it draws does not say it
    marker: shown && mark && !(tail.length === 0 && (dayIndex(shown.all, mark) === shown.win.b || (zone.mode === 'now' && shown.win.b === shown.all.length - 1))) ? dayIndex(shown.all, mark) : null,
  }

  const dim = vm ? '' : 'opacity-60'
  const chart = (
    <section aria-label={t.obsChSection} aria-busy={series.status === 'loading'} className="space-y-3">
      {series.status === 'loading' && !shown && <Skeleton />}
      {series.status === 'error' && <ObservatoryNotice error={series.error} onRetry={series.retry} />}
      {shown && shown.all.length === 0 && (
        <p role="note" className="glass obs-card rounded-2xl px-4 py-3 text-sm text-cream/80">{t.obsChNoDataWindow}</p>
      )}
      {shown && shown.all.length > 0 && (
        <div className={`transition-opacity ${dim}`}>
          <WeatherChart vm={shown.vm} timeline={timeline} speciesName={speciesName} range={range} future={future} tail={tail} mark={mark} canPick={canPick} reach={reach} onPickDay={pickDay} />
        </div>
      )}
    </section>
  )
  // The page can put the chart where it wants (see ObservedZone); the events list is inside its card
  return typeof children === 'function' ? children({ chart }) : chart
}
