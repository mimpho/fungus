import { useRef } from 'react'
import { X } from 'lucide-react'
import { useApp } from '../../../contexts/AppContext'
import { IC, resolveUrl } from '../../../lib/helpers'

/**
 * A filter in force, with its ×. The look of the map's pills (white on olive), with the olive that reaches
 * 4.5:1. The × is 30px to the eye and 44px to the finger.
 */
function Pill({ label, removeLabel, onRemove, photo = undefined, className = '', testId }) {
  return (
    <span data-testid={testId} className={`pointer-events-auto relative h-[30px] flex items-center rounded-full bg-[var(--nav-active)] text-white text-[14px] font-medium ${photo === undefined ? 'pl-3' : 'pl-[3px]'} ${className}`}>
      {photo !== undefined && (
        <span aria-hidden="true" className="shrink-0 w-[24px] h-[24px] mr-[6px] rounded-full overflow-hidden bg-white/15">
          {photo && <img src={resolveUrl(photo)} alt="" className="w-full h-full object-cover" onError={e => { e.currentTarget.style.visibility = 'hidden' }} />}
        </span>
      )}
      <span className="min-w-0 truncate">{label}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        title={removeLabel}
        data-testid={`${testId}-remove`}
        className="relative shrink-0 w-[30px] h-[30px] flex items-center justify-center rounded-full hover:bg-white/15 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80 before:absolute before:-inset-[7px] before:content-['']"
      >
        <X size={14} aria-hidden="true" />
      </button>
    </span>
  )
}

/**
 * The head of the zone's filters, the same in the right column, in the sheet (closed and open) and in the side
 * panel and its button: «Zona filtrada por» over the species and the date, which says that this is a filter.
 * A filter in force is a pill with its own ×: the species chosen, and a date that is not «now». What is not a
 * filter in force is plain text. At the right, the filter's icon, or `trailing` instead.
 * `summary`: { speciesId, photo, name, dateText (null while the limits are unknown), pillText (a shorter one for
 * the date's pill, or null), dateActive }.
 * With `onOpen` the whole head is also a button (`openProps` go on it), behind the pills.
 * «Zona filtrada por» is a heading like the other cards', wherever the filters are: it makes them read as a block.
 * The heading is drawn like the zone's name in the layer's header. A filter's pill stands 8px under it; plain text
 * sits closer. Either way the head is 64px tall (26 of heading and 38 under it), so that taking a filter off does
 * not move what is below.
 */
export function ZoneFilterHeader({ summary, onClearSpecies, onClearDate, trailing = null, onOpen = null, openProps = {}, className = '' }) {
  const { t } = useApp()
  const rootRef = useRef(null)
  // The pill goes with its ×: the focus stays on the head
  const clear = action => () => {
    action()
    ;(rootRef.current?.querySelector('[data-filters-open]') ?? rootRef.current)?.focus({ preventScroll: true })
  }
  const { speciesId, photo, name, dateText, pillText, dateActive } = summary
  return (
    <div ref={rootRef} tabIndex={-1} data-testid="zone-filter-header" className={`relative w-full min-w-0 flex items-center text-left outline-none ${className}`}>
      {onOpen && (
        <button
          type="button"
          onClick={onOpen}
          data-filters-open=""
          data-drag-ok=""
          className="absolute inset-0 rounded-[inherit] touch-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cream/60"
          {...openProps}
        />
      )}
      <div className={`w-full min-w-0 flex items-start gap-2 ${onOpen ? 'pointer-events-none' : ''}`}>
        {/* What is not a pill lets the taps through to the button behind */}
        <div className={`relative min-w-0 flex-1 flex flex-col ${onOpen ? 'pointer-events-none' : ''}`}>
          <h3 className="truncate font-display font-bold text-[22px] leading-[26px] tracking-[0.3px] text-cream">{t.obsZoneFilteredBy}</h3>
          <div className={`h-[30px] flex items-center gap-2 min-w-0 text-[15px] font-medium text-cream ${speciesId || dateActive ? 'mt-[8px]' : 'mt-[2px] mb-[6px]'}`}>
            {speciesId
              ? <Pill testId="zone-pill-species" className="min-w-0 shrink" photo={photo} label={name} removeLabel={t.obsZoneRemoveSpecies} onRemove={clear(onClearSpecies)} />
              : <span className="min-w-0 truncate">{name}</span>}
            {dateText && !speciesId && !dateActive && <span aria-hidden="true" className="-mx-1">·</span>}
            {dateText && (dateActive
              ? <Pill testId="zone-pill-date" className="shrink-0" label={pillText ?? dateText} removeLabel={t.obsZoneRemoveDate} onRemove={clear(onClearDate)} />
              : <span data-testid="zone-filter-date" className="shrink-0">{dateText}</span>)}
          </div>
        </div>
        {trailing
          ? <span className="relative self-center">{trailing}</span>
          : <span aria-hidden="true" className="relative pointer-events-none shrink-0 mt-[3px] text-cream [&>svg]:w-[20px] [&>svg]:h-[20px]">{IC.filter}</span>}
      </div>
    </div>
  )
}
