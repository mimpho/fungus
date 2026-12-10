import { useMemo, useState } from 'react'
import { useApp } from '../../contexts/AppContext'
import { useSpecies } from '../../hooks/useSpecies'
import { useSpeciesRows } from '../../hooks/useSpeciesRows'
import { SpeciesCard } from './SpeciesCard'
import { SpeciesPreview } from './SpeciesPreview'

/**
 * The mushrooms tagged on a corner as a block of its own, «Setas que podemos encontrar», read in the corner's dialog: a mini card for
 * each one, the species' own card (SpeciesCard, centred: photo to the edges, names under it, lifts with a shadow under the pointer). The title
 * is styled as the one of the photos. The card opens the species' sheet over whatever is open, as the tag pills do. Nothing is drawn for an empty list. `ids` are catalogue ids; an unknown one shows as its id, with no photo.
 */
export function SpeciesMiniCards({ ids }) {
  const { t } = useApp()
  const rows = useSpeciesRows()
  const { species: catalog } = useSpecies()
  const [viewing, setViewing] = useState(null) // id of the species whose catalogue modal is open
  const items = useMemo(() => {
    const byId = new Map(rows.map(r => [r.id, r]))
    return (ids ?? []).map(id => byId.get(id) ?? { id, name: id, scientific: '', photo: null })
  }, [rows, ids])
  if (!items.length) return null
  const open = viewing && (catalog ?? []).find(s => s.id === viewing)
  return (
    <section data-testid="species-cards" aria-label={t.obsCornerSpeciesFound} className="grid gap-3">
      <h4 className="text-[11px] uppercase tracking-[1.4px] font-medium text-coffee-light">{t.obsCornerSpeciesFound}</h4>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3">
        {items.map(r => (
          <li key={r.id} className="min-w-0">
            <SpeciesCard center row={r} onOpen={() => setViewing(r.id)} openLabel={t.obsCornerSpeciesOpen.replace('{name}', r.name)} />
          </li>
        ))}
      </ul>
      {open && <SpeciesPreview species={open} onClose={() => setViewing(null)} />}
    </section>
  )
}
