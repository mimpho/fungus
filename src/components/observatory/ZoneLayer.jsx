import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useApp } from '../../contexts/AppContext'
import { useRevealHeader } from '../../hooks/useRevealHeader'
import { useMediaQuery } from '../../hooks/useMediaQuery'

/**
 * The observed zone's layer over the whole screen (the site's header too), like a full-screen dialog, with its own
 * header: the zone's title and the ×. From 1024px up it stays put; under that it leaves with the scroll and comes
 * back going up, like the site's (`useRevealHeader`); `--zone-head-shown` says how much of it is in view, for what sticks under it.
 *
 * It owns the scroll's state so that scrolling does not render the page (the map is behind it): `children` comes
 * already built. The zone draws its title into the slot handed to `setHeaderSlot`.
 * `autoFocus`: the zone was opened from a dialog that is gone with the previous one, so the focus comes here.
 */
export function ZoneLayer({ onClose, drop, setHeaderSlot, autoFocus = false, onAutoFocused, children }) {
  const { t } = useApp()
  const [layer, setLayer] = useState(null)
  const headRef = useRef(null)
  const heightRef = useRef(88)
  const [headH, setHeadH] = useState(null)
  const reveal = useRevealHeader(layer, heightRef)
  // On desktop the header stays put, with the zone's score in it once the thermometer is gone; under 1024px it
  // leaves with the scroll and comes back going up
  const pinned = useMediaQuery('(min-width: 1024px)')
  const offset = pinned ? 0 : reveal.offset
  const transition = pinned ? 'none' : reveal.transition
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
    if (!layer || !autoFocus) return
    layer.focus({ preventScroll: true })
    onAutoFocused?.()
  }, [layer]) // eslint-disable-line react-hooks/exhaustive-deps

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
        {/* As tall as the site's header (--header-h, published by Layout), which the layer covers */}
        <div className="max-w-7xl mx-auto h-[var(--header-h,5.5rem)] flex items-center gap-3 px-4">
          <div ref={setHeaderSlot} className="min-w-0 flex-1" />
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
      {/* Under lg the zone's closed filters (a bar or a floating button) are over the foot of the page: it keeps room for them */}
      <div className="max-w-7xl mx-auto px-4 pt-6 pb-24 max-lg:pb-[calc(136px+var(--safe-bottom,0px))] space-y-6">
        {children}
        <p className="text-xs text-cream/50 pt-4 border-t border-white/[0.06]">{t.obsDisclaimer}</p>
      </div>
    </div>,
    document.body,
  )
}
