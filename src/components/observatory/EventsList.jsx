import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useApp } from '../../contexts/AppContext'
import { eventText, frostLine } from '../../lib/chartData'
import { fill } from '../../lib/thermometer'

const TONE_BG = { trigger: 'var(--chart-good)', brake: 'var(--chart-warn)' }
const HIGHLIGHT_MS = 3000 // how long the event asked for stays lit before it fades

/**
 * «Detonantes y frenos» of the chart window, at the foot of the chart's card: a button that says how many there are
 * («5 detonantes · 2 frenos») and unfolds the same numbered events as the circles on the chart, each with what happened and
 * what it is expected to do, and, at its end, the coldest night of the period. The list is at most 450 px high and scrolls inside.
 * With none, there is nothing to unfold: the line says so. `asked` = { n } is a tap on the circle `n` of the chart: the
 * list unfolds, shows that event and highlights it for a few seconds.
 */
export function EventsList({ vm, asked = null }) {
  const { t, lang } = useApp()
  const uid = useId()
  const [open, setOpen] = useState(false)
  const [shownN, setShownN] = useState(null)
  const listRef = useRef(null)
  useEffect(() => {
    if (!asked) return
    setOpen(true)
    setShownN(asked.n)
  }, [asked])
  // The highlight goes by itself; another tap, on the same circle too, starts the count again
  useEffect(() => {
    if (shownN === null) return undefined
    const id = setTimeout(() => setShownN(null), HIGHLIGHT_MS)
    return () => clearTimeout(id)
  }, [shownN, asked])
  // Brought into view once the list is unfolded; the margins keep it clear of the header and the phone's bar
  useEffect(() => {
    if (!open || shownN === null) return
    const item = listRef.current?.querySelector(`[data-n="${shownN}"]`)
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    item?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' })
  }, [open, shownN, asked])
  const items = vm.events.map(e => ({ e, text: eventText(e, t, lang) })).filter(x => x.text)
  const frost = frostLine(vm.lowest, t, lang)
  const triggers = items.filter(x => x.text.tone === 'trigger').length
  const brakes = items.length - triggers
  const parts = []
  if (triggers) parts.push(fill(triggers === 1 ? t.obsChEvTriggerOne : t.obsChEvTriggerMany, { n: triggers }, lang))
  if (brakes) parts.push(fill(brakes === 1 ? t.obsChEvBrakeOne : t.obsChEvBrakeMany, { n: brakes }, lang))

  return (
    <section aria-label={t.obsChEvents} className="border-t border-cream/10 pt-3">
      {items.length === 0 ? (
        <div className="space-y-1">
          <p className="text-sm text-cream/70">
            <span className="font-semibold text-cream">{t.obsChEvents}</span> · {t.obsChNoEvents}
          </p>
          {frost && <p data-testid="frost-line" className="text-xs text-cream/70">{frost}</p>}
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => { setOpen(o => !o); setShownN(null) }}
            aria-expanded={open}
            aria-controls={`${uid}-list`}
            data-testid="events-toggle"
            className="w-full flex items-center justify-between gap-3 min-h-[44px] -my-1 text-left rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-cream/50"
          >
            <span className="min-w-0">
              <span className="block font-display text-xl font-bold leading-tight text-cream">{t.obsChEvents}</span>
              <span className="block text-xs text-cream/70">{parts.join(' · ')}</span>
            </span>
            <ChevronDown size={20} aria-hidden="true" className={`shrink-0 text-cream/80 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
          <div id={`${uid}-list`} hidden={!open} className="mt-2 space-y-2">
            <p className="text-xs text-cream/60">{t.obsChEventsSub}</p>
            <ol
              ref={listRef}
              data-testid="events-list"
              tabIndex={0}
              aria-label={t.obsChEventsLabel}
              className="max-h-[450px] overflow-y-auto pr-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-cream/50 rounded-xl"
            >
              {items.map(({ e, text }) => (
                <li key={`${e.type}-${e.start}-${e.n}`} data-testid="event-item" data-n={e.n} aria-current={shownN === e.n ? 'true' : undefined} className="relative isolate grid grid-cols-[1.75rem_1fr] gap-3 py-3 px-2 border-b border-cream/10 last:border-0 scroll-mt-24 scroll-mb-24">
                  {/* A layer of its own, so that only it fades and the line under the item stays straight */}
                  <span aria-hidden="true" data-testid="event-highlight" className={`absolute inset-0 -z-10 rounded-xl bg-cream/[0.08] pointer-events-none transition-opacity duration-1000 motion-reduce:transition-none ${shownN === e.n ? 'opacity-100' : 'opacity-0'}`} />
                  <span aria-hidden="true" className="w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-bold text-white" style={{ background: TONE_BG[text.tone] }}>{e.n}</span>
                  <div className="min-w-0 space-y-0.5">
                    <p className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-sm font-semibold text-cream"><span className="sr-only">{e.n}. </span>{text.date}</span>
                      <span className="text-[11px] uppercase tracking-wide" style={{ color: TONE_BG[text.tone] }}>{text.kind}</span>
                    </p>
                    <p className="text-sm text-cream/90">{text.what}</p>
                    <p className="text-xs text-cream/60">→ {text.effect}</p>
                  </div>
                </li>
              ))}
            </ol>
            {frost && <p data-testid="frost-line" className="text-xs text-cream/70">{frost}</p>}
          </div>
        </>
      )}
    </section>
  )
}
