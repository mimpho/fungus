import { ChevronRight } from 'lucide-react'
import { useMemo } from 'react'
import { useApp } from '../../contexts/AppContext'
import { useSpeciesRows } from '../../hooks/useSpeciesRows'
import { DEFAULT_KIND, kindMeta, pinSvg } from '../../lib/cornerKinds'
import { IC } from '../../lib/helpers'
import { CornerHeader, headerPhoto } from './CornerHeader'
import { CornerPhotos, useSharedPhotos } from './CornerPhotos'
import { SpeciesPills } from './SpeciesPills'
import { Markdown } from './Markdown'
import { notesAreSpeciesNames } from './CornerSummary'

// --nav-active, not the shared primary button's colour: white on that one is under 4.5:1
const CORNER_ACTION_BASE = 'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-cream/60'
export const CORNER_ACTION = `${CORNER_ACTION_BASE} bg-[var(--nav-active)] hover:brightness-110 text-white transition-all`
/** The card's «Ver mi rincón»: the secondary veil, not the primary olive of «Guardar rincón». */
export const CORNER_ACTION_SECONDARY = `${CORNER_ACTION_BASE} btn-secondary`

/** «Mis rincones ›», the way to the list of saved corners. */
export function CornerListLink({ onClick }) {
  const { t } = useApp()
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className="shrink-0 inline-flex items-center gap-0.5 min-h-[44px] text-sm font-medium text-cream/80 hover:text-cream transition-colors rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-cream/40"
    >
      {t.obsSavedListTitle}
      <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" />
    </button>
  )
}

/**
 * What a saved corner has, the same in its card and in its dialog: the pin of its kind and its name (over the header photo when it has one), its notes,
 * the species it has (as tag pills) and its photos. `photos`: the variant of CornerPhotos for the container.
 */
export function CornerDetails({ corner, saved, toponym = null, photos }) {
  const { t } = useApp()
  const rows = useSpeciesRows()
  // One list of photos for the description (the ones placed in it) and the strip, and one viewer
  const shared = useSharedPhotos(corner, () => saved.refresh(corner.id))
  const species = useMemo(() => {
    const byId = new Map(rows.map(r => [r.id, r]))
    return (corner.species_ids ?? []).map(id => byId.get(id) ?? { id, name: id, scientific: '', photo: null })
  }, [rows, corner.species_ids])
  // The place's own name, shown under the corner's when the corner has another one
  const same = x => x && corner.name?.trim().toLowerCase() === x.trim().toLowerCase()
  const place = toponym && !same(toponym.name) && !same(toponym.label) ? (toponym.label ?? toponym.name) : null

  const hasPhoto = !!headerPhoto(shared.api.photos)
  // The corner says it has a header before its photos are read: the band is there from the start, its photo comes later
  const waiting = !hasPhoto && corner.has_header && (shared.api.status === 'idle' || shared.api.status === 'loading')
  const hasHeader = hasPhoto || waiting

  return (
    <>
      {hasHeader ? (
        <CornerHeader corner={corner} photos={shared.api.photos} place={place} onOpen={shared.setViewing} onImageError={shared.api.refreshUrls} pending={waiting} />
      ) : (
      <div className="flex items-center gap-3 min-w-0">
        <span aria-hidden="true" className="shrink-0 [&>svg]:w-[26px] [&>svg]:h-[33px] [&>svg]:!filter-none" dangerouslySetInnerHTML={{ __html: pinSvg(corner.kind) }} />
        <div className="min-w-0">
          {corner.kind && corner.kind !== DEFAULT_KIND && (
            <p className="text-[11px] uppercase tracking-[1.4px] font-medium text-cream/90">
              {t[kindMeta(corner.kind).labelKey]}
            </p>
          )}
          <h3 data-testid="saved-badge" className="text-base font-semibold text-cream break-words">{corner.name}</h3>
          {place && <p data-testid="saved-place" className="text-sm text-cream/85 break-words">{place}</p>}
        </div>
      </div>
      )}

      {corner.notes && !notesAreSpeciesNames(corner.notes, species.map(r => r.scientific)) && <Markdown data-testid="saved-notes" text={corner.notes} photos={shared.api.photos} onOpenPhoto={shared.setViewing} />}

      <SpeciesPills ids={corner.species_ids} />

      <CornerPhotos corner={corner} variant={photos} shared={shared} onChanged={() => saved.refresh(corner.id)} />
    </>
  )
}

/** A saved corner to be read in its dialog, with «Mis rincones» and «Editar» at the foot (removing is in the edit form). */
export function CornerView({ corner, saved, toponym = null, onOpenList, onEdit }) {
  const { t } = useApp()
  return (
    <div data-testid="corner-view" className="space-y-4 min-w-0">
      <CornerDetails corner={corner} saved={saved} toponym={toponym} photos="dialog" />
      <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-cream/10">
        {onOpenList && <CornerListLink onClick={onOpenList} />}
        <button type="button" data-focus="edit" onClick={onEdit} className={`ml-auto ${CORNER_ACTION}`}>
          <span aria-hidden="true" className="[&>svg]:w-4 [&>svg]:h-4">{IC.pencil}</span>
          {t.obsSavedEdit}
        </button>
      </div>
    </div>
  )
}
