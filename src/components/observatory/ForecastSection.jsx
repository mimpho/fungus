import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../../contexts/AppContext'
import { usePointData } from '../../hooks/usePointData'
import { fetchPointForecast } from '../../services/observatoryService'
import { STEP_DAYS, arrowsFor, buildWindow, centerFor } from '../../lib/forecastData'
import { addDays, todayIso } from '../../lib/layerDays'
import { ObservatoryNotice } from './ObservatoryNotice'
import { SCROLL_THIN } from './scrollStyles'

const ICON = {
  sun: 'M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7z',
  cloud: 'M7 18h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 7 11a3.5 3.5 0 0 0 0 7z',
  rain: 'M7 14h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 7 7a3.5 3.5 0 0 0 0 7zM9 17l-1 3M13 17l-1 3M17 17l-1 3',
}
const WIND_ICON = 'M3 8h9a3 3 0 1 0-3-3M3 12h14a3 3 0 1 1-3 3M3 16h7'
const ICON_COLOR = { sun: 'text-yellow-400', cloud: 'text-cream/60', rain: 'text-[var(--ui-rain-text)]' }
// The tint tells the tags apart; their text is the ink, for 4.5:1 on every card in both themes
const tag = background => ({ background, color: 'rgb(var(--color-cream-rgb))' })
const TAG_STYLE = {
  frost: tag('var(--ui-rain-bg)'),
  hot: tag('color-mix(in srgb, var(--ui-score-mid-bar) 28%, transparent)'),
  rain: tag('color-mix(in srgb, var(--ui-score-high-bar) 20%, transparent)'),
}

function Skeleton() {
  // About the card's height with a one-line title (it changes with the width, not with the week)
  return <div aria-hidden="true" className="glass obs-card rounded-2xl h-[560px] sm:h-[420px] animate-pulse" />
}

// The zone's day (today on «now»): gold border over a tint of it. A forecast day, today included, keeps its
// dashed border; one that is not the zone's has no fill
const CHOSEN = { background: 'color-mix(in srgb, var(--color-coffee-light) 16%, transparent)' }

function dayClass(d) {
  const line = d.forecast ? 'border-dashed' : 'border-solid'
  if (d.marked) return `${line} border-coffee-light`
  return d.forecast ? `${line} border-cream/[0.45]` : `${line} border-transparent bg-cream/[0.05]`
}

/** What a day's card holds. A day without data keeps every row, with dashes. */
function DayContent({ d }) {
  return (
    <>
      <span className="text-[14px] font-semibold text-cream capitalize">
        {d.weekday} <span className="font-normal text-cream/80 whitespace-nowrap">{d.dayMonth}</span>
      </span>
      <span className="flex items-center justify-center gap-2 sm:gap-3 self-center h-[40px]">
        {d.gap ? (
          <span className="text-[18px] sm:text-[19px] text-cream/80 whitespace-nowrap">{d.maxText}° / {d.minText}°</span>
        ) : (
          <>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 w-[32px] h-[32px] sm:w-[40px] sm:h-[40px] ${ICON_COLOR[d.kind]}`}>
              <path d={ICON[d.kind]} />
            </svg>
            <span className="flex flex-col leading-tight">
              <span className="text-[18px] sm:text-[19px] font-semibold text-cream">{d.maxText}</span>
              <span className="text-[13px] sm:text-[14px] text-cream/80">{d.minText}</span>
            </span>
          </>
        )}
      </span>
      {/* Rain and wind: a 20 px cell for the bar or the icon and the text next to it; the rain text sits on the bar's base line */}
      <span className="flex items-end gap-2 h-6 text-[12px] sm:text-xs text-cream whitespace-nowrap">
        <span className="w-5 h-full flex items-end justify-center">
          <span className="w-2.5 rounded-t-[3px] bg-[var(--ui-rain-text)]" style={{ height: d.bar }} />
        </span>
        <span className="leading-none translate-y-[2px]">{d.rainText}</span>
      </span>
      <span className="flex items-center gap-2 h-6 text-[12px] sm:text-xs text-cream whitespace-nowrap">
        <span className="w-5 flex items-center justify-center">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-cream/70">
            <path d={WIND_ICON} />
          </svg>
        </span>
        {d.windText}
      </span>
      {/* The tag's place is always kept: days with no tags are as tall as the others */}
      <span className="flex items-center h-[22px] text-[11px] font-medium whitespace-nowrap">
        {d.gap && <span className="text-cream">{d.noDataLabel}</span>}
        {d.tag && <span className="rounded-full px-2 py-0.5" style={TAG_STYLE[d.tag]}>{d.tagLabel}</span>}
      </span>
    </>
  )
}

/** One day. It is a button only if tapping it can make it the zone's date. */
function DayCard({ d, noData, onPick }) {
  const box = `w-full h-full rounded-xl border-2 p-2.5 sm:p-3 flex flex-col items-start gap-2 text-left min-w-0 ${dayClass(d)}`
  const style = d.marked ? CHOSEN : undefined
  const content = <DayContent d={{ ...d, noDataLabel: noData }} />
  return (
    <li data-day={d.iso} className="w-[136px] sm:w-[156px] shrink-0 snap-start">
      {d.selectable ? (
        <button type="button" onClick={() => onPick(d)} aria-label={d.aria} aria-pressed={d.marked}
          className={`${box} cursor-pointer hover:bg-cream/[0.09] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-cream`} style={style}>
          <span aria-hidden="true" className="contents">{content}</span>
        </button>
      ) : (
        <div className={box} style={style}>
          <span className="sr-only">{d.aria}</span>
          <span aria-hidden="true" className="contents">{content}</span>
        </div>
      )}
    </li>
  )
}

/** The arrows keep their place and the focus at the ends: `aria-disabled`, not `disabled`. */
function DaysArrow({ label, back, off, onClick }) {
  return (
    <button type="button" aria-label={label} title={label} aria-disabled={off} onClick={off ? undefined : onClick}
      className={`w-[44px] h-[44px] shrink-0 rounded-full border border-cream/[0.3] bg-cream/[0.05] flex items-center justify-center text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-cream ${off ? 'opacity-35 cursor-default' : 'cursor-pointer hover:bg-cream/[0.12]'}`}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
      </svg>
    </button>
  )
}

/**
 * How many days an arrow moves them: STEP_DAYS, or fewer where fewer cards fit, always one less than
 * fit. So one of the days in view is still there after it.
 */
function stepFor(row) {
  const [one, two] = row.children
  const fit = Math.floor(row.clientWidth / (two.offsetLeft - one.offsetLeft))
  return Math.min(STEP_DAYS, Math.max(1, fit - 1))
}

/**
 * Where the row stands when its days change. After an arrow (`held.current`, set on the click) it stays
 * where it was and the days move along it. A new date that moves the days opens the row on it (or on
 * today); within the same days, the row only scrolls if the card is not fully in view: a tapped card
 * does not move.
 */
function useRowPosition(ref, first, target, held) {
  const shown = useRef(null)
  useLayoutEffect(() => {
    const row = ref.current
    if (!row) { shown.current = null; return }
    const sameDays = shown.current === first
    shown.current = first
    const at = held.current
    held.current = null
    // Set again: scroll snapping would otherwise follow the card it was on
    if (at !== null && !sameDays) { row.scrollLeft = at; return }
    const card = target ? row.querySelector(`[data-day="${target}"]`) : null
    if (!card) { if (!sameDays) row.scrollLeft = 0; return }
    const left = card.offsetLeft - row.offsetLeft
    const visible = left >= row.scrollLeft && left + card.offsetWidth <= row.scrollLeft + row.clientWidth
    if (!sameDays || !visible) row.scrollLeft = left - (row.clientWidth - card.offsetWidth) / 2
  })
}

/**
 * «El tiempo en …»: seven days of weather around the zone's date. Days before today come from the
 * series the chart loads (`climate`, its last days seen: another species brings the same weather),
 * today and after from the cell's stored forecast, the one the calendar draws too. The arrows move
 * the days without changing the date; tapping a day does (`onPick(iso | null)`, null = «now»).
 */
export function ForecastSection({ point, zoneName, zone, limits, series, climate, onPick }) {
  const { t, lang } = useApp()
  const fc = usePointData(fetchPointForecast, point)
  const today = todayIso()
  const chosen = zone.mode === 'now' ? null : zone.date
  // The middle of the seven days: the arrows move it, and a date they do not hold takes it along
  const dateKey = chosen ?? 'now'
  const [view, setView] = useState(() => ({ key: dateKey, center: centerFor(today, chosen ?? today) }))
  const center = view.key === dateKey ? view.center : centerFor(view.center, chosen ?? today)
  if (view.key !== dateKey) setView({ key: dateKey, center })

  const forecast = fc.status === 'ready' ? fc.data.days ?? [] : null
  const ready = forecast !== null && climate !== null
  const arrows = arrowsFor({ center, today, floor: limits?.floor, forecast })
  const vm = useMemo(
    () => (ready ? buildWindow({ center, today, marked: chosen ?? today, limits, series: climate, forecast }, t, lang) : null),
    [ready, center, today, chosen, limits, climate, forecast, t, lang],
  )
  const row = useRef(null)
  const held = useRef(null)
  const target = vm ? (vm.days.find(d => d.marked) ?? vm.days.find(d => d.isToday))?.iso : null
  useRowPosition(row, vm?.days[0].iso ?? null, target, held)

  const failed = fc.status === 'error' ? fc : series.status === 'error' && climate === null ? series : null
  const go = direction => {
    held.current = row.current.scrollLeft
    setView({ key: dateKey, center: addDays(center, direction * stepFor(row.current)) })
  }

  return (
    <section aria-labelledby={vm ? 'obs-fc-title' : undefined} aria-busy={!vm && !failed} className="space-y-3 min-w-0">
      {!vm && !failed && <Skeleton />}
      {failed && <ObservatoryNotice error={failed.error} onRetry={failed.retry} />}
      {vm && !failed && (
        <article className="glass obs-card rounded-2xl p-5 space-y-4 min-w-0">
          <div className="space-y-1">
            <div className="flex items-start justify-between gap-x-3">
              <h3 id="obs-fc-title" className="font-display text-2xl text-cream min-w-0">{t.obsFcTitle.replace('{name}', zoneName)}</h3>
              <div className="flex gap-2">
                <DaysArrow back label={t.obsFcPrev} off={!arrows.back} onClick={() => go(-1)} />
                <DaysArrow label={t.obsFcNext} off={!arrows.forward} onClick={() => go(1)} />
              </div>
            </div>
            {/* Room for the lines the sentence may take, so that moving the days does not move the card's height */}
            <p data-testid="forecast-summary" aria-live="polite" className="text-[13px] leading-[18px] text-cream/70 min-h-[54px] sm:min-h-[36px]">{vm.summary}</p>
          </div>

          {/* The days are a row that slides sideways at every width (it bleeds to the card's edges): seven fixed-width cards instead of a squeezed grid */}
          <ol ref={row} aria-label={t.obsFcDays} className={`flex gap-2 overflow-x-auto snap-x scroll-px-5 -mx-5 px-5 pb-1.5 ${SCROLL_THIN}`}>
            {vm.days.map(d => <DayCard key={d.iso} d={d} noData={t.obsFcNoData} onPick={picked => onPick(picked.isToday ? null : picked.iso)} />)}
          </ol>

          <p className="text-xs text-cream/70">{t.obsFcNote}</p>
        </article>
      )}
    </section>
  )
}
