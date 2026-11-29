import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useApp } from '../../contexts/AppContext'
import { useRevealHeader } from '../../hooks/useRevealHeader'

/**
 * The observed zone's layer over the whole screen (the site's header too), like a full-screen dialog, with its own
 * header: the zone's title, the corner button and the ×. Under 640px the button has a line of its own under the
 * title; from 640px it sits beside the ×. The header leaves with the scroll and comes back going up, like the
 * site's (`useRevealHeader`); `--zone-head-shown` says how much of it is in view, for what sticks under it.
 *
 * It owns the scroll's state so that scrolling does not render the page (the map is behind it): `children` comes
 * already built. The zone draws its title, button and filter bar into the slots handed to the three setters.
 * `autoFocus`: the zone was opened from a dialog that is gone with the previous one, so the focus comes here.
 */
export function ZoneLayer({ onClose, drop, setHeaderSlot, setActionSlot, setFiltersSlot, autoFocus = false, onAutoFocused, children }) {
  const { t } = useApp()
  const [layer, setLayer] = useState(null)
  const headRef = useRef(null)
  const heightRef = useRef(88)
  const sentinelRef = useRef(null)
  const barRef = useRef(null)
  const [headH, setHeadH] = useState(null)
  const { offset, transition } = useRevealHeader(layer, heightRef)
  // The bar of filters is fixed under the header once the zone scrolls up to it; only then do its pills get a shadow
  const [stuck, setStuck] = useState(false)

  useEffect(() => {
    const head = headRef.current
    if (!head || typeof ResizeObserver === 'undefined') return undefined
    const measure = () => { heightRef.current = head.offsetHeight; setHeadH(head.offsetHeight) }
    const ro = new ResizeObserver(measure)
    ro.observe(head)
    measure()
    return () => ro.disconnect()
  }, [layer])

  useEffect(() => {
    if (!layer) return undefined
    // Stuck = the sentinel (just above the bar) has gone up past where the bar stays
    const check = () => {
      const sentinel = sentinelRef.current
      const bar = barRef.current
      if (sentinel && bar) setStuck(bar.getBoundingClientRect().top - sentinel.getBoundingClientRect().top > 1)
    }
    check()
    layer.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => { layer.removeEventListener('scroll', check); window.removeEventListener('resize', check) }
  }, [layer])

  useEffect(() => {
    if (!layer || !autoFocus) return
    layer.focus({ preventScroll: true })
    onAutoFocused?.()
  }, [layer]) // eslint-disable-line react-hooks/exhaustive-deps

  // Stable: a new ref function on every scroll would take the slot away and give it back
  const setBar = useCallback(el => { barRef.current = el; setFiltersSlot(el) }, [setFiltersSlot])
  const slide = transition === 'none' ? 'none' : 'top 0.25s ease'

  return createPortal(
    <div
      ref={setLayer}
      role="dialog"
      aria-modal="true"
      aria-label={t.obsTitle}
      tabIndex={-1}
      className="page-gradient fixed inset-0 z-[150] overflow-y-auto overscroll-contain outline-none"
      style={{ '--zone-drop': drop, ...(headH != null && { '--zone-head-shown': `${Math.max(0, headH + offset)}px` }) }}
    >
      {/* The iPhone app's status bar strip stays; the header goes up behind it */}
      <div className="status-strip sticky top-0 z-20" aria-hidden="true" />
      {/* Hidden, a control reached with the keyboard brings it back */}
      <div
        ref={headRef}
        data-testid="zone-header"
        className="sticky top-[var(--strip-h)] z-10 pt-[var(--zone-drop)] glass-olive border-b border-white/[0.06] [[data-theme=light]_&]:border-[var(--border-default)] [&:has(:focus-visible)]:![transform:none]"
        style={{ transform: `translateY(${offset}px)`, transition }}
      >
        {/* From 640px one line as tall as the site's header (--header-h, published by Layout), which the layer covers */}
        <div className="max-w-7xl mx-auto flex flex-wrap sm:flex-nowrap items-center gap-x-3 px-4 sm:h-[var(--header-h,5.5rem)]">
          <div ref={setHeaderSlot} className="min-w-0 flex-1 h-[64px] sm:h-auto flex flex-col justify-center" />
          {/* Under 640px, the second line (after the ×); its height is kept while the button arrives */}
          <div ref={setActionSlot} className="order-last w-full h-[56px] pb-[12px] sm:order-none sm:w-auto sm:h-[44px] sm:pb-0 shrink-0" />
          <button
            type="button"
            onClick={onClose}
            aria-label={t.obsZoneClose}
            title={t.obsZoneClose}
            className="shrink-0 w-[44px] h-[44px] flex items-center justify-center rounded-xl text-cream/70 hover:text-cream hover:bg-white/10 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-cream/40"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
      {/* The zone's active filters (species, days): a bar under the header that keeps its place in the page and, when the zone scrolls up to it, stays fixed under what shows of the header. No background; its pills have a shadow only while it is fixed */}
      <div ref={sentinelRef} aria-hidden="true" className="h-px -mb-px" />
      <div
        ref={setBar}
        data-stuck={stuck}
        className="group sticky top-[calc(var(--strip-h)+var(--zone-head-shown,var(--header-h,5.5rem))+1px)] z-10 pointer-events-none empty:hidden"
        style={{ transition: slide }}
      />
      <div className="max-w-7xl mx-auto px-4 pt-6 pb-24 space-y-6">
        {children}
        <p className="text-xs text-cream/50 pt-4 border-t border-white/[0.06]">{t.obsDisclaimer}</p>
      </div>
    </div>,
    document.body,
  )
}
