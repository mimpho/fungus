import { ChevronRight } from 'lucide-react'
import { useMemo } from 'react'
import { useApp } from '../../contexts/AppContext'
import { useSpeciesRows } from '../../hooks/useSpeciesRows'
import { DEFAULT_KIND, kindMeta, pinSvg } from '../../lib/cornerKinds'
import { IC } from '../../lib/helpers'
import { CornerPhotos } from './CornerPhotos'
import { SpeciesPills } from './SpeciesPills'
import { notesAreSpeciesNames } from './CornerSummary'

/**
 * A saved corner to be read, the content of its dialog: the pin of its kind and its name, its notes, the species
 * it has (as tag pills), its photos, and at the foot «Mis rincones» and «Editar» (removing is in the edit form).
 */
export function CornerView({ corner, saved, toponym = null, onOpenList, onEdit }) {
  const { t } = useApp()
  const rows = useSpeciesRows()
  const species = useMemo(() => {
    const byId = new Map(rows.map(r => [r.id, r]))
    return (corner.species_ids ?? []).map(id => byId.get(id) ?? { id, name: id, scientific: '', photo: null })
  }, [rows, corner.species_ids])
  // The place's own name, shown under the corner's when the corner has another one
  const same = x => x && corner.name?.trim().toLowerCase() === x.trim().toLowerCase()
  const place = toponym && !same(toponym.name) && !same(toponym.label) ? (toponym.label ?? toponym.name) : null

  return (
    <div data-testid="corner-card" className="space-y-4 min-w-0">
      <div className="flex items-center gap-3 min-w-0">
        <span aria-hidden="true" className="shrink-0 [&>svg]:w-[26px] [&>svg]:h-[33px] [&>svg]:!filter-none" dangerouslySetInnerHTML={{ __html: pinSvg(corner.kind) }} />
        <div className="min-w-0">
          {corner.kind && corner.kind !== DEFAULT_KIND && (
            <p className="text-[11px] uppercase tracking-[1.4px] font-medium text-coffee-light">
              {t[kindMeta(corner.kind).labelKey]}
            </p>
          )}
          <h3 data-testid="saved-badge" className="text-base font-semibold text-cream break-words">{corner.name}</h3>
          {place && <p data-testid="saved-place" className="text-sm text-cream/70 break-words">{place}</p>}
        </div>
      </div>

      {corner.notes && !notesAreSpeciesNames(corner.notes, species.map(r => r.scientific)) && <p className="text-sm text-cream/75 whitespace-pre-line break-words">{corner.notes}</p>}

      <SpeciesPills ids={corner.species_ids} />

      <CornerPhotos corner={corner} variant="dialog" onChanged={() => saved.refresh(corner.id)} />

      <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-cream/10">
        {onOpenList && (
          <button
            type="button"
            onClick={onOpenList}
            aria-haspopup="dialog"
            className="inline-flex items-center gap-0.5 min-h-[44px] text-sm font-medium text-cream/80 hover:text-cream transition-colors rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-cream/40"
          >
            {t.obsSavedListTitle}
            <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
        {/* --nav-active, not the shared primary button's colour: white on that one is under 4.5:1 */}
        <button type="button" data-focus="edit" onClick={onEdit} className="ml-auto inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[var(--nav-active)] hover:brightness-110 text-white text-sm font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-cream/60">
          <span aria-hidden="true" className="[&>svg]:w-4 [&>svg]:h-4">{IC.pencil}</span>
          {t.obsSavedEdit}
        </button>
      </div>
    </div>
  )
}
