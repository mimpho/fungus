import { useEffect, useState } from 'react'
import { useApp } from '../../../contexts/AppContext'
import { getScoreBand } from '../../../lib/scoreBands'
import { fill, formatDay } from '../../../lib/thermometer'
import { ScorePill } from '../../ui/ScorePill'

/** True once `node` has gone up past the layer's header: the whole of it, not a part. */
function usePassedHeader(node) {
  const [passed, setPassed] = useState(false)
  useEffect(() => {
    if (!node || typeof IntersectionObserver === 'undefined') return undefined
    const head = node.closest('[role="dialog"]')?.querySelector('[data-testid="zone-header"]')
    const top = head?.offsetHeight ?? 0
    const io = new IntersectionObserver(
      ([entry]) => setPassed(!entry.isIntersecting && entry.boundingClientRect.top < top),
      { rootMargin: `-${top}px 0px 0px 0px` },
    )
    io.observe(node)
    return () => { io.disconnect(); setPassed(false) }
  }, [node])
  return passed
}

/**
 * The thermometer cut down to its score, in the observed zone's header (desktop, where the header stays put):
 * the pill, the band and the day it is of. It shows once the thermometer's card (`node`) has scrolled away, and
 * takes the zone back to the top. `snap` is the /point/snapshot answer; `stale`: another day's is on its way.
 */
export function ZoneHeaderScore({ node, snap, stale = false }) {
  const { t, lang } = useApp()
  const passed = usePassedHeader(node)
  if (!passed || !snap) return null
  const band = getScoreBand(snap.score)
  const day = formatDay(snap.date, lang)
  const forecast = snap.basis === 'forecast' && snap.date > snap.last_data_date
  const when = forecast ? fill(t.obsZoneBarForecast, { date: day }, lang) : day
  function toTop(e) {
    const layer = e.currentTarget.closest('[role="dialog"]')
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // The button goes with the scroll: the focus stays in the layer
    layer?.focus({ preventScroll: true })
    layer?.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' })
  }
  return (
    <button
      type="button"
      onClick={toTop}
      data-testid="zone-header-score"
      aria-label={fill(t.obsZoneScoreTop, { score: snap.score, band: t[band.obsKey], when }, lang)}
      title={t.obsZoneScoreTopTitle}
      className={`shrink-0 min-h-[44px] flex items-center gap-2.5 px-2 rounded-xl text-left hover:bg-cream/[0.08] outline-none focus-visible:ring-2 focus-visible:ring-cream/40 [animation:animUpOpacity_0.2s_ease_both] motion-reduce:[animation:none] ${stale ? 'opacity-60' : ''}`}
    >
      <ScorePill score={snap.score} size="lg" />
      <span>
        <span className="block font-display text-[19px] font-bold leading-none text-cream">{t[band.obsKey]}</span>
        <span className="block mt-1 text-xs leading-none text-cream/70">{when}</span>
      </span>
    </button>
  )
}
