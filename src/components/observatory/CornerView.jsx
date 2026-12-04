import { ChevronRight, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { useApp } from '../../contexts/AppContext'
import { useSpeciesRows } from '../../hooks/useSpeciesRows'
import { BigCta } from './BigCta'
import { OBSERVE_SCENES } from './BigCtaScenes'
import { CornerTitle, headerState, placeName } from './CornerHeader'
import { CornerPhotos } from './CornerPhotos'
import { SpeciesPills } from './SpeciesPills'
import { LabelTags } from './LabelTags'
import { Markdown } from './Markdown'
import { emptySpots, notesAreSpeciesNames } from './CornerSummary'

/** «Mis rincones ›», the way to the list of saved corners. `chip`: a dark chip, to sit over a photo. */
export function CornerListLink({ onClick, chip = false }) {
  const { t } = useApp()
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className={`shrink-0 inline-flex items-center gap-0.5 text-sm font-medium transition-colors rounded-lg outline-none focus-visible:ring-2 ${chip ? 'min-h-[36px] pl-3 pr-2 bg-black/45 text-white/90 hover:text-white focus-visible:ring-white/70' : 'min-h-[44px] text-cream/80 hover:text-cream focus-visible:ring-cream/40'}`}
    >
      {t.obsSavedListTitle}
      <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" />
    </button>
  )
}

/** An empty spot of the corner's view: where the description or the photos would be, one under the other, each opening the form on it. */
function EmptySpot({ label, onClick }) {
  return (
    <button
      type="button"
      data-testid="corner-empty"
      onClick={onClick}
      className="flex w-full items-center justify-center gap-2 min-h-[56px] px-4 rounded-2xl border-2 border-dashed border-cream/25 text-sm text-cream/80 transition-colors hover:border-cream/50 hover:text-cream outline-none focus-visible:ring-2 focus-visible:ring-cream/40"
    >
      <Plus size={18} strokeWidth={2} aria-hidden="true" />
      {label}
    </button>
  )
}

/**
 * What a saved corner has, read in its dialog: the pin of its kind and its name (the dialog draws them over the header photo when it has one), its notes,
 * the species it has (as tag pills) and its photos. `photos`: the variant of CornerPhotos for the container.
 */
export function CornerDetails({ corner, saved, toponym = null, photos, shared, onAdd = null, onLabel = null }) {
  const { t } = useApp()
  const rows = useSpeciesRows()
  const species = useMemo(() => {
    const byId = new Map(rows.map(r => [r.id, r]))
    return (corner.species_ids ?? []).map(id => byId.get(id) ?? { id, name: id, scientific: '', photo: null })
  }, [rows, corner.species_ids])
  const place = placeName(corner, toponym)
  // With a header photo the dialog draws the title over it, at the window's top; without one the title is here
  const { band } = headerState(corner, shared.api)
  // What a corner saved with nothing in it can still be given, the most important first: each opens the form on it
  const prompts = emptySpots(corner, species.map(r => r.scientific))

  return (
    <>
      {!band && <CornerTitle corner={corner} place={place} />}

      {/* The tags go first, right under the title: the species, then the user's own labels, in one flowing line */}
      {((corner.species_ids?.length ?? 0) > 0 || (corner.labels?.length ?? 0) > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          <SpeciesPills ids={corner.species_ids} className="!contents" />
          <LabelTags labels={corner.labels} className="!contents" onSelect={onLabel} />
        </div>
      )}

      {onAdd && prompts.includes('notes') && <EmptySpot label={t.obsEmptyAddNotes} onClick={() => onAdd('notes')} />}
      {corner.notes && !notesAreSpeciesNames(corner.notes, species.map(r => r.scientific)) && <Markdown data-testid="saved-notes" text={corner.notes} photos={shared.api.photos} onOpenPhoto={shared.setViewing} />}

      <CornerPhotos corner={corner} variant={photos} shared={shared} onChanged={() => saved.refresh(corner.id)} />
    </>
  )
}

/**
 * A saved corner to be read in its dialog, with «Mis rincones» at the foot (editing is the pencil beside the ×, removing
 * is in the edit form). `shared`: the corner's photos and viewer (`useSharedPhotos`), owned by the dialog, which also
 * draws the header photo.
 */
export function CornerView({ corner, saved, toponym = null, onOpenList, shared, onObserve = null, onAdd = null }) {
  const { t } = useApp()
  return (
    <div data-testid="corner-view" className="space-y-4 min-w-0">
      <CornerDetails corner={corner} saved={saved} toponym={toponym} photos="dialog" shared={shared} onAdd={onAdd} onLabel={onOpenList} />
      {onOpenList && (
        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-cream/10">
          <CornerListLink onClick={() => onOpenList()} />
        </div>
      )}
      {/* Opened from the map: the same block as the map's panel, last of all */}
      {onObserve && (
        <div className="max-w-[350px] mx-auto">
          <BigCta title={t.obsPointObserveShort} subtitle={t.obsCtaObserveSub} onClick={onObserve} scenes={OBSERVE_SCENES} testId="corner-observe" />
        </div>
      )}
    </div>
  )
}
