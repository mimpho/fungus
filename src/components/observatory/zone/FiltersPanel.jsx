import { useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useApp } from '../../../contexts/AppContext'
import { BackCloseScope, useBackClose } from '../../../hooks/useBackClose'
import { useDialogFocus } from '../../../hooks/useDialogFocus'
import { fill } from '../../../lib/thermometer'
import { ZoneFilterHeader } from './ZoneFilterHeader'
import { useZoneEscape } from './useZoneEscape'

function Panel({ onClose, head, slider, list }) {
  const { t } = useApp()
  const ref = useRef(null)
  useDialogFocus(ref)
  useZoneEscape(true, onClose)
  const close = (
    <button
      type="button"
      onClick={onClose}
      aria-label={t.obsZoneFiltersClose}
      title={t.obsZoneFiltersClose}
      data-testid="zone-panel-close"
      className="shrink-0 w-[44px] h-[44px] flex items-center justify-center rounded-full text-cream hover:bg-cream/10 outline-none focus-visible:ring-2 focus-visible:ring-cream/50"
    >
      <X size={20} aria-hidden="true" />
    </button>
  )
  return (
    <>
      {/* Not dimmed, so the date's effect stays in view; a tap outside only closes */}
      <div aria-hidden="true" data-testid="zone-panel-outside" className="fixed inset-0 z-30" onClick={onClose} />
      <section
        ref={ref}
        role="dialog"
        aria-label={t.obsZoneFilters}
        tabIndex={-1}
        data-testid="zone-panel"
        /* black shadow in the class: a commented literal, the same in both themes */
        className="fixed top-0 bottom-0 right-0 z-30 w-[calc(min(360px,60vw)+env(safe-area-inset-right,0px))] pr-[env(safe-area-inset-right,0px)] pt-[var(--safe-top,0px)] flex flex-col bg-[var(--surface-olive)] shadow-[-8px_0_28px_rgba(0,0,0,0.35)] outline-none"
      >
        {/* The same head as the button that opened it, with the × where the filter's icon is */}
        <div className="shrink-0 h-[76px] px-3 flex items-center border-b border-cream/10">
          <ZoneFilterHeader {...head} trailing={close} />
        </div>
        <div className="shrink-0 px-3 py-1 border-b border-cream/10">{slider}</div>
        <div className="flex-1 min-h-0 pt-3">{list}</div>
      </section>
    </>
  )
}

/**
 * The zone's filters on a short landscape screen under 1024px: a floating button with the species and the date,
 * which opens a panel from the right. ×, Esc, Back and a tap outside close it; the button stays.
 * `head`: as in FiltersSheet. `slider` stays fixed under the head and `list` scrolls.
 */
export function FiltersPanel({ head, slider, list }) {
  const { t } = useApp()
  const [open, setOpen] = useState(false)
  useBackClose(open, () => setOpen(false))
  const label = [head.summary.name, head.summary.dateText].filter(Boolean).join(' · ')
  return (
    <BackCloseScope.Provider value>
      <div /* black shadow in the class: a commented literal, the same in both themes */ className="fixed z-20 right-[calc(12px+env(safe-area-inset-right,0px))] bottom-[calc(12px+var(--safe-bottom,0px))] w-[min(340px,70vw)] h-[80px] px-5 py-[8px] flex items-center rounded-[24px] bg-[var(--surface-olive)] border border-cream/20 shadow-[0_6px_20px_rgba(0,0,0,0.4)]">
        <ZoneFilterHeader
          {...head}
          className="h-full rounded-[16px]"
          onOpen={() => setOpen(true)}
          openProps={{ 'data-testid': 'zone-panel-button', 'aria-haspopup': 'dialog', 'aria-expanded': open, 'aria-label': fill(t.obsZoneFiltersOpen, { summary: label }) }}
        />
      </div>
      {open && <Panel onClose={() => setOpen(false)} head={head} slider={slider} list={list} />}
    </BackCloseScope.Provider>
  )
}
