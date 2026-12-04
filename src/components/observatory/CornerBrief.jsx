import { ChevronRight } from 'lucide-react'
import { useApp } from '../../contexts/AppContext'
import { useCornerPhotos } from '../../hooks/useCornerPhotos'
import { useSpeciesRows } from '../../hooks/useSpeciesRows'
import { plainExtract } from '../../lib/markdownExtract'
import { CornerHeader, CornerTitle, headerState, placeName } from './CornerHeader'
import { notesAreSpeciesNames } from './CornerSummary'
import { LabelTags } from './LabelTags'

const SHOWN = 3
const EXTRACT_MAX = 200
const LABELS_SHOWN = 2

/**
 * A saved corner in brief, the same on the map's panel and in the observed zone's card: its title (the header photo's
 * band when it has one), two lines of its description and up to three of its photos. The whole of it is one button
 * that opens the corner's dialog, where it is read in full and edited; nothing inside is a control of its own.
 * When its own box is 500 px wide or more (a container query, whatever the page's layout) and it has a header photo, the photo
 * is a column on the left (rounded on its right side) and the text goes beside it; narrower, the band is on top (rounded below).
 * It has no padding of its own around the header: the band runs edge to edge of the card or block that holds it, which
 * must not pad it.
 * `buttonRef` is for the focus to come back to when the dialog closes.
 */
export function CornerBrief({ corner, toponym = null, onOpen, buttonRef = undefined }) {
  const { t } = useApp()
  const rows = useSpeciesRows()
  const api = useCornerPhotos(corner.id, corner.photo_count, undefined, corner.updated_at)
  const { status, photos } = api
  const waiting = status === 'idle' || status === 'loading'
  const { hasPhoto, band } = headerState(corner, api)
  const names = rows.filter(r => corner.species_ids?.includes(r.id)).map(r => r.scientific)
  const extract = corner.notes && !notesAreSpeciesNames(corner.notes, names) ? plainExtract(corner.notes, EXTRACT_MAX) : ''
  // The header is already the band: the thumbnails are the other photos (the corner knows how many before they are read)
  const others = photos.filter(p => !p.is_header)
  const expected = Math.max((corner.photo_count ?? 0) - (corner.has_header ? 1 : 0), 0)
  const total = waiting ? expected : others.length
  const place = placeName(corner, toponym)

  return (
    <div data-testid="corner-brief" className="cb-root group relative min-w-0 overflow-hidden rounded-2xl">
      <button
        ref={buttonRef}
        type="button"
        data-testid="corner-action"
        aria-haspopup="dialog"
        onClick={onOpen}
        aria-label={`${corner.name}. ${t.obsCornerOpen}`}
        className="absolute inset-0 z-10 rounded-2xl outline-none transition-colors group-hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cream/60"
      />
      <div className="cb-grid pointer-events-none">
        {band
          ? <div className="cb-media"><CornerHeader flush plain corner={corner} photos={photos} place={place} pending={!hasPhoto} /></div>
          : <div className="p-4 pb-0"><CornerTitle plain corner={corner} place={place} /></div>}
        <div className="cb-body flex flex-col gap-3 p-4">
          {/* Side by side the title is not over the photo: it opens the column of text (see `.cb-root` in styles.css) */}
          {band && <div className="cb-title-side"><CornerTitle plain corner={corner} place={place} /></div>}
          <LabelTags labels={corner.labels} max={LABELS_SHOWN} size="sm" onGround />
          {extract && <p data-testid="saved-notes" className="line-clamp-2 break-words text-sm text-cream/85">{extract}</p>}
          {total > 0 && (
            <ul aria-hidden="true" className="flex gap-2" data-testid="corner-brief-photos">
              {(waiting ? Array.from({ length: Math.min(total, SHOWN) }, (_, i) => ({ id: `w${i}` })) : others.slice(0, SHOWN)).map(p => (
                <li key={p.id} className={`h-[56px] flex-1 max-w-[110px] overflow-hidden rounded-lg bg-cream/[0.08] ${waiting ? 'animate-pulse' : ''}`}>
                  {p.thumb_url && <img src={p.thumb_url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />}
                </li>
              ))}
              {total > SHOWN && (
                <li className="flex h-[56px] items-center px-1 text-sm font-medium text-cream/80">+{total - SHOWN}</li>
              )}
            </ul>
          )}
          <p className="mt-auto flex items-center justify-end gap-0.5 text-sm font-medium text-cream/85">
            {t.obsCornerOpen}
            <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" />
          </p>
        </div>
      </div>
    </div>
  )
}
