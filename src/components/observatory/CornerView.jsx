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
export function CornerDetails({ corner, saved, toponym = null, photos, shared, onAdd = null, onLabel = null, badge = null, heroShown = null }) {
  const { t } = useApp()
  const rows = useSpeciesRows()
  const species = useMemo(() => {
    const byId = new Map(rows.map(r => [r.id, r]))
    return (corner.species_ids ?? []).map(id => byId.get(id) ?? { id, name: id, scientific: '', photo: null })
  }, [rows, corner.species_ids])
  const place = placeName(corner, toponym)
  // With a header photo the dialog draws the title over it, at the window's top; without one the title is here
  // `heroShown`: the dialog says whether it draws a header (its photo, or the forest's stand-in); alone, the photo decides
  const band = heroShown ?? headerState(corner, shared.api).band
  // What a corner saved with nothing in it can still be given, the most important first: each opens the form on it
  const prompts = emptySpots(corner, species.map(r => r.scientific))

  return (
    <>
      {!band && badge && <div>{badge}</div>}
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
 * comes from, or, in a zone's view, adding it as a corner or going to the one that was added); `ground` paints it the earth (what is yours).
 */
export function CornerView({ corner, saved, toponym = null, onOpenList, shared, onObserve = null, onAdd = null, cta = null, badge = null, heroShown = null }) {
  const { t } = useApp()
  return (
    <div data-testid="corner-view" className="space-y-4 min-w-0">
      <CornerDetails corner={corner} saved={saved} toponym={toponym} photos="dialog" shared={shared} onAdd={onAdd} onLabel={onOpenList} badge={badge} heroShown={heroShown} />
      {/* The foot of the view: «Observar zona» (the one on olive), `cta` when there is one and, always last (at the right), «Ver mis rincones» (still, with the map and its pins). All in one row
          while they fit (see `.cta-foot` in map.css), otherwise one under the other at the full width. «Ver mis rincones» alone keeps the right half. */}
      {(onObserve || onOpenList || cta) && (
        <div className="cta-foot">
          <div className="cta-foot__grid" data-n={[onObserve, onOpenList, cta].filter(Boolean).length} data-alone={(!onObserve && !cta) || undefined}>
            {onObserve && <BigCta title={t.obsPointObserveShort} subtitle={t.obsCtaObserveSub} onClick={onObserve} scenes={OBSERVE_SCENES} className="cta-big--olive" testId="corner-observe" />}
            {cta && <BigCta still scenes={[HeartScene]} className={cta.ground ? 'cta-big--ground' : ''} title={cta.title} subtitle={cta.subtitle} onClick={cta.onClick} testId="corner-cta" />}
            {onOpenList && <BigCta still scenes={CORNERS_SCENES} title={t.obsSavedListOpen} onClick={() => onOpenList()} haspopup="dialog" testId="corner-list" />}
          </div>
        </div>
      )}
    </div>
  )
}
