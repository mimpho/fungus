import { useMemo, useState } from 'react'
import { useApp } from '../../contexts/AppContext'
import { useSpecies } from '../../hooks/useSpecies'
import { useSpeciesRows } from '../../hooks/useSpeciesRows'
import { SCROLL_THIN } from './scrollStyles'
import { SpeciesPreview } from './SpeciesPreview'

/**
 * The mushrooms tagged on a corner as tag pills: the name, and a × beside it when `onRemove` is
 * given (the edit dialog); `size` 'sm' is the map panel's: smaller pills in one line that scrolls sideways (edge to edge of the card). The name opens the species' sheet over whatever is open. Nothing is
 * drawn for an empty list. `ids` are catalogue ids; an unknown one shows as its id.
 */
export function SpeciesPills({ ids, onRemove, size = 'md', className = '' }) {
  const { t } = useApp()
  const rows = useSpeciesRows()
  const { species: catalog } = useSpecies()
  const [viewing, setViewing] = useState(null) // id of the species whose catalogue modal is open
  const items = useMemo(() => {
    const byId = new Map(rows.map(r => [r.id, r]))
    return (ids ?? []).map(id => byId.get(id) ?? { id, name: id })
  }, [rows, ids])
  if (!items.length) return null
  const small = size === 'sm'
  const open = viewing && (catalog ?? []).find(s => s.id === viewing)
  return (
    <>
      <ul className={`flex gap-2 ${small ? `flex-nowrap overflow-x-auto -mx-4 px-4 pb-1.5 ${SCROLL_THIN}` : 'flex-wrap'} ${className}`} aria-label={t.obsCornerSpecies} data-testid="species-pills">
        {items.map(r => (
          <li key={r.id} className={`inline-flex items-center rounded-full bg-[var(--ui-pill-bg)] backdrop-blur-[16px] text-cream max-w-full transition-colors hover:[background-color:var(--ui-pill-hover)] focus-within:[background-color:var(--ui-pill-hover)] ${small ? 'shrink-0 text-xs' : 'text-sm'} ${onRemove ? 'pl-3 pr-1 py-1' : small ? 'px-2.5 py-0.5' : 'px-3 py-1'}`}>
            <button
              type="button"
              onClick={() => setViewing(r.id)}
              title={r.scientific || r.name}
              aria-label={t.obsCornerSpeciesOpen.replace('{name}', r.name)}
              className={`${small ? 'whitespace-nowrap' : 'truncate'} outline-none`}
            >
              {r.name}
            </button>
            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(r.id)}
                aria-label={t.obsCornerSpeciesRemove.replace('{name}', r.name)}
                className="ml-1 shrink-0 w-6 h-6 flex items-center justify-center rounded-full text-cream/60 hover:text-cream hover:bg-white/10 transition-colors"
              >
                <svg width="10" height="10" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            )}
          </li>
        ))}
      </ul>
      {open && <SpeciesPreview species={open} onClose={() => setViewing(null)} />}
    </>
  )
}
