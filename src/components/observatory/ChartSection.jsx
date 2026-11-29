import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../../contexts/AppContext'
import { futureDays, prepareSeries } from '../../lib/chartData'
import { commitOf, resolveWindow, sameWindow } from '../../lib/timeline'
import { ObservatoryNotice } from './ObservatoryNotice'
import { WeatherChart } from './WeatherChart'

function Skeleton() {
  return <div aria-hidden="true" className="glass obs-card rounded-2xl h-[28rem] animate-pulse" />
}

/**
 * The chart of the observed point (its events list is at the foot of its card). `series` is the request the
 * zone makes (one per species, with the whole series, MAX_API_DAYS days); the window over it ({ until, days }
 * of the URL) is only a slice of it, so moving the timeline asks for nothing. The window's end is the zone's
 * date (`zone`, see zoneDate.js); the end cannot go before `floor`, the oldest day that can be chosen. While the window is being dragged the chart follows the
 * pointer (`draft`) and the page's window is only changed on release. `species` is the id being
 * looked at (or null) and `range` its thermal range, drawn as a band on the temperature tab.
 */
export function ChartSection({ series, zone, floor = null, speciesName, range, until, days, onWindow, calendar = null, children }) {
  const { t } = useApp()
  const all = series.status === 'ready' ? series.data.days ?? [] : null
  const committed = useMemo(() => (all ? resolveWindow(all, until, days) : null), [all, until, days])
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

  function commit(next) {
    if (!shown || (sameWindow(next, committed) && !next.toNow)) { setDraft(null); return }
    const written = commitOf(shown.all, next, committed, { until, days })
    if (written.until === until && written.days === days) { setDraft(null); return }
    setDraft(next)
    onWindow(written.until, written.days)
  }

  // The score chart always has room for the days that follow the window, so that moving back does
  // not rescale it: those days are the real ones between the window and today, then the forecast
  // (as many days ahead as there is room for). At the last day they are all forecast.
  const { tail, future } = useMemo(() => {
    if (!shown || calendar?.status !== 'ready') return { tail: [], future: [] }
    const ahead = futureDays(calendar.data, shown.all[shown.all.length - 1]?.date)
    const real = Math.min(ahead.length, shown.all.length - 1 - shown.win.b)
    return {
      tail: shown.all.slice(shown.win.b + 1, shown.win.b + 1 + real),
      future: ahead.slice(0, ahead.length - real),
    }
  }, [shown, calendar?.status, calendar?.data])

  // The first day of the shown series the window's end can reach
  const floorIndex = shown && floor ? Math.max(0, shown.all.findIndex(d => d.date >= floor)) : 0
  const timeline = shown && {
    series: shown.all,
    win: shown.win,
    bounds: { length: shown.all.length, days, floor: floorIndex },
    onDraft: setDraft,
    onCommit: commit,
    onToday: () => { setDraft(null); onWindow(null, days) },
    isNow: zone.mode === 'now',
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
          <WeatherChart vm={shown.vm} timeline={timeline} speciesName={speciesName} range={range} future={future} tail={tail} mark={zone.mode === 'future' ? zone.date : null} />
        </div>
      )}
    </section>
  )
  // The page can put the chart where it wants (see ObservedZone); the events list is inside its card
  return typeof children === 'function' ? children({ chart }) : chart
}
