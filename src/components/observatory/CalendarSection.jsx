import { useMemo, useRef, useState } from 'react'
import { useApp } from '../../contexts/AppContext'
import { addMonths, bandLegend, buildMonth, dayDetail, monthOf, monthRange, scoresByDate, weekdayLabels } from '../../lib/calendarData'
import { addDays, daysBetween, todayIso } from '../../lib/layerDays'
import { isSelectable } from '../../lib/zoneDate'
import { ObservatoryNotice } from './ObservatoryNotice'
import { RoundArrow } from './RoundArrow'
import { ScorePill } from '../ui/ScorePill'

/**
 * What `.obs-cal-fill` (glass.css) reads: a day is a score pill, its band's solid colour and ink. An estimate and
 * a day of a neighbouring month take only a tint of it, under the theme's ink.
 */
function fillStyle(bandKey, faint = null) {
  return { '--cal-band': `var(--ui-score-${bandKey}-fill)`, ...(faint && { '--cal-faint': faint }) }
}

// How much of its colour a faint day takes, over the card
const FAINT_ESTIMATE = '40%'
const FAINT_OUTSIDE = '24%'

const faintOf = cell => (cell.outside ? FAINT_OUTSIDE : cell.basis === 'estimate' ? FAINT_ESTIMATE : null)

function cellFill(cell) {
  return cell.bandKey ? fillStyle(cell.bandKey, faintOf(cell)) : undefined
}

/** The ink of a day: its pill's over a solid fill, the theme's over a tint or an empty day. */
function cellInk(cell) {
  return cell.bandKey && !faintOf(cell) ? `var(--ui-score-${cell.bandKey}-ink)` : 'rgb(var(--color-cream-rgb))'
}

function Skeleton() {
  return <div aria-hidden="true" className="glass obs-card rounded-2xl h-[40rem] animate-pulse" />
}

/**
 * The frame of a day. Past days are filled; forecast ones add a dashed line; estimates a dotted one over a
 * faint fill. The zone's day takes a thick line, dashed when it is forecast (today included), in the theme's
 * ink so that it stands out from the card.
 */
function frame(cell) {
  const style = cell.basis === 'estimate' ? 'border-dotted' : cell.basis === 'forecast' || cell.isToday ? 'border-dashed' : 'border-solid'
  if (cell.chosen) return `border-[3px] ${style} border-[color:rgb(var(--color-cream-rgb))]`
  if (cell.basis === 'forecast') return 'border-[1.5px] border-dashed border-[color:color-mix(in_srgb,var(--cal-ink)_75%,transparent)]'
  if (cell.basis === 'estimate') return 'border-[1.5px] border-dotted border-[color:color-mix(in_srgb,var(--cal-ink)_65%,transparent)]'
  return 'border-[1.5px] border-solid border-transparent'
}

function CellContent({ cell, todayLabel }) {
  // The days of the neighbouring months are dimmed by their fill, not by opacity: their text keeps its contrast
  return (
    <span aria-hidden="true" className="absolute inset-0 flex flex-col justify-between px-px py-0.5 sm:px-1.5 sm:py-1 text-[color:var(--cal-ink)]">
      {/* On a narrow phone a day is some 29 px wide inside the thick line: «Today» needs the smaller size */}
      <span data-testid="calendar-day-label" className={`font-semibold leading-tight text-left whitespace-nowrap pl-0.5 sm:pl-0 ${cell.isToday ? 'text-[10px] tracking-[-0.2px] sm:tracking-normal' : 'text-[11px]'} sm:text-xs`}>{cell.isToday ? todayLabel : cell.dayNumber}</span>
      <span className={`font-display text-lg sm:text-xl leading-none text-right whitespace-nowrap pr-0.5 sm:pr-0 ${cell.outside ? 'font-medium' : 'font-bold'}`}>
        {cell.basis === 'estimate' && <span className="text-[11px] sm:text-sm font-medium mr-0.5">≈</span>}
        {cell.score ?? ''}
      </span>
    </span>
  )
}

/** One day: a button if it has a score, so that it can be tapped to be chosen or to be read. */
function Cell({ cell, todayLabel, tabbable, onTap }) {
  const style = { ...cellFill(cell), '--cal-ink': cellInk(cell) }
  const box = `obs-cal-fill relative block w-full h-[52px] sm:h-[58px] rounded-lg ${frame(cell)}`
  const props = { 'data-testid': 'calendar-cell', 'data-day': cell.iso, 'data-basis': cell.basis ?? 'none', style }
  if (cell.score === null) {
    return (
      <span {...props} className={box}>
        <span className="sr-only">{cell.aria}</span>
        <CellContent cell={cell} todayLabel={todayLabel} />
      </span>
    )
  }
  return (
    <button type="button" {...props} aria-label={cell.aria} aria-pressed={cell.chosen} aria-current={cell.isToday ? 'date' : undefined}
      tabIndex={tabbable ? 0 : -1} onClick={() => onTap(cell.iso)}
      className={`${box} cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cream`}>
      <CellContent cell={cell} todayLabel={todayLabel} />
    </button>
  )
}

function Legend({ t }) {
  const sample = 'w-3.5 h-3.5 rounded border-[1.5px] border-cream/70'
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-cream/70">
      {bandLegend(t).map(b => (
        <span key={b.key} className="inline-flex items-center gap-1.5">
          {/* At the band's full strength: a faint sample would be lost against the card */}
          <span aria-hidden="true" className="obs-cal-fill w-3.5 h-3.5 rounded" style={fillStyle(b.key)} />
          {b.label}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className={`${sample} border-dashed`} />
        {t.obsCalLegendForecast}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className={`${sample} border-dotted`} />
        <span aria-hidden="true">≈</span> {t.obsCalLegendEstimate}
      </span>
    </div>
  )
}

/** The line under the grid: the score large, the day and its band, and what the score comes from. */
function Detail({ detail }) {
  return (
    <div role="status" aria-live="polite" data-testid="calendar-detail" className="flex items-center gap-3 border-t border-cream/10 pt-3 min-h-[64px]">
      {detail.score === null
        ? <span className="font-display text-4xl font-bold leading-none w-[2.4rem] text-center shrink-0 text-cream">–</span>
        : <ScorePill score={detail.score} size="lg" />}
      <span className="min-w-0">
        <span className="block text-sm font-medium text-cream capitalize-first">{detail.title}</span>
        <span className="block text-xs text-cream/70">{detail.note}</span>
      </span>
    </div>
  )
}

/**
 * «¿Cuándo me conviene ir?»: the score day by day, a month at a time. Days up to the last one with data
 * come from the chart's series (`series`), what happened with the stored data; the rest from the calendar's
 * answer (`cal`), first with the forecast and then as an estimate without it («≈»). The pager only changes
 * the month shown; a new date takes the calendar to its month. Tapping a day that can be chosen sets the
 * zone's date (`onPick(iso | null)`, null = «now»); any other with a score only shows its detail.
 * Another species keeps the month, dimmed until its figures arrive.
 */
export function CalendarSection({ cal, series, zone, limits, speciesName, onPick }) {
  const { t, lang } = useApp()
  const today = todayIso()
  // The day drawn as the zone's: today on «now»
  const chosen = zone.mode === 'now' ? today : zone.date

  const ready = cal.status === 'ready' && series.status === 'ready'
  const scores = useMemo(
    () => (ready ? scoresByDate(series.data.days, cal.data.days, cal.data.last_data_date) : null),
    [ready, series.data, cal.data],
  )
  // The last figures stay on screen while another species' arrive
  const lastRef = useRef(null)
  if (scores) lastRef.current = { scores, forecast: cal.data.forecast_days ?? 0 }
  const loading = cal.status === 'loading' || series.status === 'loading'
  const failed = cal.status === 'error' ? cal : series.status === 'error' ? series : null
  const shown = failed ? null : scores ? lastRef.current : loading ? lastRef.current : null

  // The month and the day in the detail follow the date; the pager and a tap move them until it changes
  const [view, setView] = useState({ key: chosen, month: monthOf(chosen), day: chosen })
  if (view.key !== chosen) setView({ key: chosen, month: monthOf(chosen), day: chosen })
  const { month, day } = view.key === chosen ? view : { month: monthOf(chosen), day: chosen }

  const range = shown ? monthRange(shown.scores) : null
  const vm = useMemo(
    () => (shown ? buildMonth({ month, today, chosen, scores: shown.scores }, t, lang) : null),
    [shown?.scores, month, today, chosen, t, lang], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const detail = shown ? dayDetail(day, { today, scores: shown.scores, limits }, t, lang) : null

  // One day of the grid is reached with Tab (the detail's, or the first of the month); the arrow keys move among them
  const grid = useRef(null)
  const withScore = vm ? vm.cells.filter(c => c.score !== null) : []
  const tabDay = (withScore.find(c => c.iso === day) ?? withScore.find(c => !c.outside) ?? withScore[0])?.iso
  function keys(e) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    const from = e.target.dataset?.day
    if (!step || !from) return
    e.preventDefault()
    // On to the next day with a score in that direction, within the grid
    let iso = addDays(from, step)
    while (Math.abs(daysBetween(from, iso)) < 42) {
      const button = grid.current.querySelector(`button[data-day="${iso}"]`)
      if (button) { button.focus(); return }
      iso = addDays(iso, step)
    }
  }

  function tap(iso) {
    if (isSelectable(iso, limits, today)) {
      const next = iso === today ? null : iso
      // A day of a neighbouring month takes the calendar to its month, as any new date does
      if (iso === chosen) setView({ key: chosen, month, day: iso })
      else onPick(next)
    } else {
      setView({ key: chosen, month, day: iso })
    }
  }

  return (
    <section aria-labelledby={vm ? 'obs-cal-title' : undefined} aria-busy={loading} className="space-y-3 min-w-0">
      {loading && !vm && <Skeleton />}
      {failed && <ObservatoryNotice error={failed.error} onRetry={failed.retry} />}
      {!loading && !failed && !range && (
        <p role="note" className="glass obs-card rounded-2xl px-4 py-3 text-sm text-cream/80">{t.obsCalEmpty}</p>
      )}
      {vm && range && (
        <article className={`obs-cal glass obs-card rounded-2xl p-5 space-y-4 min-w-0 transition-opacity ${scores ? '' : 'opacity-60'}`}>
          <div className="min-w-0">
            <h3 id="obs-cal-title" className="font-display text-2xl text-cream">{t.obsCalTitle}</h3>
            <p className="text-[13px] text-cream/70">
              {speciesName ? t.obsCalSubSpecies.replace('{name}', speciesName) : t.obsCalSubGeneric}
            </p>
          </div>

          {/* Room for the lines the sentence may take, so that paging does not move the card's height */}
          <p data-testid="calendar-summary" aria-live="polite" className="text-[15px] leading-[21px] text-cream min-h-[84px] sm:min-h-[42px]">{vm.summary}</p>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <h4 data-testid="calendar-month" aria-live="polite" className="font-display text-xl text-cream capitalize-first">{vm.title}</h4>
              <div className="flex gap-2">
                <RoundArrow back label={t.obsCalPrevMonth} off={month <= range.first} onClick={() => setView({ key: chosen, month: addMonths(month, -1), day })} />
                <RoundArrow label={t.obsCalNextMonth} off={month >= range.last} onClick={() => setView({ key: chosen, month: addMonths(month, 1), day })} />
              </div>
            </div>
            <div aria-hidden="true" className="grid grid-cols-7 gap-1 sm:gap-1.5 text-[11px] uppercase tracking-[0.5px] text-cream/70">
              {weekdayLabels(lang).map(d => <span key={d}>{d}</span>)}
            </div>
            <div ref={grid} role="group" aria-label={t.obsCalGridLabel} onKeyDown={keys} className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {vm.cells.map(c => <Cell key={c.iso} cell={c} todayLabel={t.obsCalLegendToday} tabbable={c.iso === tabDay} onTap={tap} />)}
            </div>
          </div>

          <Detail detail={detail} />
          <Legend t={t} />
          <p className="text-xs text-cream/70">{shown.forecast > 0 ? t.obsCalNoteForecast : t.obsCalNoteNoForecast}</p>
        </article>
      )}
    </section>
  )
}
