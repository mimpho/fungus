import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../../contexts/AppContext'
import { BackCloseScope, useBackClose } from '../../../hooks/useBackClose'
import { useSheetDrag } from '../../../hooks/useSheetDrag'
import { fill } from '../../../lib/thermometer'
import { SheetHandle } from '../SheetHandle'
import { ZoneFilterHeader } from './ZoneFilterHeader'
import { useZoneEscape } from './useZoneEscape'

const CLOSED = 0, MIDDLE = 1, TALL = 2
// Heights in px: the handle (20) and the filters' head (56)
const CLOSED_PX = 76
const HEIGHT = {
  [CLOSED]: `calc(${CLOSED_PX}px + var(--safe-bottom, 0px))`,
  // The middle one leaves the page in view above it, with room for the slider and some of the list
  [MIDDLE]: 'min(max(58dvh, 440px), calc(100dvh - 110px))',
  [TALL]: 'calc(100dvh - var(--safe-top, 0px) - 12px)',
}
const DRAG_PX = 40 // a drag shorter than this goes back where it was

/**
 * The zone's filters under 1024px (not on a short landscape screen): a bottom sheet over the page. Closed it is
 * a bar with the species and the date; a tap opens the middle height and a drag up the tall one. The handle, a
 * drag down, Esc and Back go back one height, down to the bar, which never goes away. The page is not dimmed.
 * `head`: ZoneFilterHeader's `summary`, `onClearSpecies` and `onClearDate`. `slider` stays fixed and `list`
 * scrolls under it.
 */
export function FiltersSheet({ head, slider, list }) {
  const { t } = useApp()
  const [level, setLevel] = useState(CLOSED)
  const [drag, setDrag] = useState(null) // { from: height in px, dy }
  const ref = useRef(null)
  const dragFrom = useRef(0)

  // One history entry for each height above the bar, so that Back goes down one at a time
  useBackClose(level >= MIDDLE, () => setLevel(CLOSED))
  useBackClose(level >= TALL, () => setLevel(MIDDLE))
  const lower = () => setLevel(l => Math.max(CLOSED, l - 1))
  useZoneEscape(level > CLOSED, lower)

  useSheetDrag(ref, {
    direction: 'both',
    onStart: () => { dragFrom.current = ref.current.offsetHeight; setDrag({ from: dragFrom.current, dy: 0 }) },
    onMove: dy => setDrag({ from: dragFrom.current, dy }),
    onEnd: dy => {
      setDrag(null)
      if (dy <= -DRAG_PX) setLevel(l => Math.min(TALL, l + 1))
      else if (dy >= DRAG_PX) lower()
    },
  })

  // The focus follows: into the sheet when the bar opens it, back to the bar when it closes with the focus inside
  const shown = useRef(level)
  useEffect(() => {
    const was = shown.current
    shown.current = level
    const el = ref.current
    if (!el || was === level) return
    const lost = !document.activeElement || document.activeElement === document.body
    if (level === CLOSED && (lost || el.contains(document.activeElement))) el.querySelector('[data-filters-open]')?.focus({ preventScroll: true })
    else if (was === CLOSED && lost) el.querySelector('[data-sheet-handle]')?.focus({ preventScroll: true })
  }, [level])

  // While dragged up from the bar, the open content is already there, uncovering as the sheet grows
  const open = level > CLOSED || (drag != null && drag.dy < 0)
  const label = [head.summary.name, head.summary.dateText].filter(Boolean).join(' · ')
  const height = drag ? `clamp(${HEIGHT[CLOSED]}, ${drag.from - drag.dy}px, ${HEIGHT[TALL]})` : HEIGHT[level]

  return (
    <BackCloseScope.Provider value>
      <section
        ref={ref}
        aria-label={t.obsZoneFilters}
        data-testid="zone-sheet"
        data-level={level}
        className={`fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[640px] flex flex-col overflow-hidden rounded-t-[18px] bg-[var(--map-surface)] shadow-[0_-8px_28px_rgba(0,0,0,0.35)] pb-[var(--safe-bottom,0px)] ${drag ? '' : 'transition-[height] duration-[250ms] ease-out'}`}
        style={{ height }}
      >
        <SheetHandle className="h-[20px] items-center" onToggle={() => setLevel(l => (l === CLOSED ? MIDDLE : l - 1))} />
        {/* The head stays in place when the sheet opens: closed, the whole of it opens it (its pills' × only take
            their filter off) */}
        <div data-testid="zone-sheet-bar" className={`shrink-0 h-[56px] px-4 pb-[8px] flex items-center ${open ? 'border-b border-cream/10' : ''}`}>
          <ZoneFilterHeader
            {...head}
            className="h-full"
            onOpen={open ? null : () => setLevel(MIDDLE)}
            openProps={{ 'data-testid': 'zone-sheet-open', 'aria-expanded': false, 'aria-label': fill(t.obsZoneFiltersOpen, { summary: label }) }}
          />
        </div>
        {/* Hidden, not taken away, when closed: what the list was narrowed to is kept */}
        <div className={open ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
          <div className="shrink-0 px-3 pt-2 pb-2 border-b border-cream/10">{slider}</div>
          <div className="flex-1 min-h-0 pt-3">{list}</div>
        </div>
      </section>
    </BackCloseScope.Provider>
  )
}
