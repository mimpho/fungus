import { Plus } from 'lucide-react'
import { useMemo } from 'react'
import { useApp } from '../../contexts/AppContext'
import { useSpeciesRows } from '../../hooks/useSpeciesRows'
import { BigCta } from './BigCta'
import { CORNERS_SCENES, HeartScene, OBSERVE_SCENES } from './BigCtaScenes'
import { CornerTitle, headerState, placeName } from './CornerHeader'
import { CornerPhotos } from './CornerPhotos'
import { SpeciesMiniCards } from './SpeciesMiniCards'
import { LabelTags } from './LabelTags'
import { Markdown } from './Markdown'
import { emptySpots, notesAreSpeciesNames } from './CornerSummary'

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
 * its labels, the species it has (a block of mini cards) and its photos. `photos`: the variant of CornerPhotos for the container.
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

      {/* The user's own labels (olive) go first, right under the title */}
      <LabelTags labels={corner.labels} onSelect={onLabel} />

      {onAdd && prompts.includes('notes') && <EmptySpot label={t.obsEmptyAddNotes} onClick={() => onAdd('notes')} />}
      {corner.notes && !notesAreSpeciesNames(corner.notes, species.map(r => r.scientific)) && <Markdown data-testid="saved-notes" text={corner.notes} photos={shared.api.photos} onOpenPhoto={shared.setViewing} />}

      {/* The mushrooms of the corner, a block of its own with a mini card each */}
      <SpeciesMiniCards ids={corner.species_ids} />

      <CornerPhotos corner={corner} variant={photos} shared={shared} onChanged={() => saved.refresh(corner.id)} />
    </>
  )
}

/**
 * A saved corner to be read in its dialog, with «Mis rincones» at the foot (editing is the pencil beside the ×, removing
 * is in the edit form). `shared`: the corner's photos and viewer (`useSharedPhotos`), owned by the dialog, which also
 * draws the header photo. `cta` = { title, subtitle, onClick, poi }: one more button across the foot (the zone of interest this corner
 * comes from, or, in a zone's view, adding it as a corner or going to the one that was added); `poi` paints it the pin's red.
 */
export function CornerView({ corner, saved, toponym = null, onOpenList, shared, onObserve = null, onAdd = null, cta = null }) {
  const { t } = useApp()
  return (
    <div data-testid="corner-view" className="space-y-4 min-w-0">
      <CornerDetails corner={corner} saved={saved} toponym={toponym} photos="dialog" shared={shared} onAdd={onAdd} onLabel={onOpenList} />
      {/* The foot of the view, two buttons of half the width: «Observar zona» at the left (only when opened from the map: opened from the observed
          zone it is right under the window, so it is left out) and «Ver mis rincones» at the right (still, with the map and its pins; «Observar zona» is the one on olive); one under the other on a narrow window */}
      {(onObserve || onOpenList || cta) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {onObserve && <BigCta title={t.obsPointObserveShort} subtitle={t.obsCtaObserveSub} onClick={onObserve} scenes={OBSERVE_SCENES} className="cta-big--olive" testId="corner-observe" />}
          {onOpenList && <BigCta still scenes={CORNERS_SCENES} className={onObserve ? '' : 'sm:col-start-2'} title={t.obsSavedListOpen} onClick={() => onOpenList()} haspopup="dialog" testId="corner-list" />}
          {cta && <BigCta still scenes={[HeartScene]} className={`sm:col-span-2 ${cta.poi ? 'cta-big--poi' : ''}`} title={cta.title} subtitle={cta.subtitle} onClick={cta.onClick} testId="corner-cta" />}
        </div>
      )}
    </div>
  )
}
