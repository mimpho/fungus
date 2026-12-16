import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { useApp } from '../../contexts/AppContext'
import { useCornerPhotos } from '../../hooks/useCornerPhotos'
import { useSpeciesRows } from '../../hooks/useSpeciesRows'
import { forestPicture } from '../../lib/habitat'
import { plainExtract } from '../../lib/markdownExtract'
import { CornerHeader, CornerTitle, headerState, placeName } from './CornerHeader'
import { notesAreSpeciesNames } from './CornerSummary'
import { LabelTags } from './LabelTags'

const SHOWN = 3
const THUMB = 48 // px, a square
const THUMB_GAP = 8 // px, between squares
const ROW_GAP = 12 // px, between the squares and the pill
const SAFETY = 4 // px left over, so a rounding never pushes the pill
const EXTRACT_MAX = 200
const LABELS_SHOWN = 2

/** The call to action of a brief: one pill-shaped button, text and arrow on a single background (a visual only: the brief's own button is the control).
 * White glass, as over a photo; `onSurface` (no photo behind it): in the light theme the text and arrow take the theme's ink; `onMap` (the point's card), the pill also takes that
 * card's own colour. */
// Dark glass in both themes and over a photo or a card alike: white on a dark veil reads on a pale photo and on the light theme's cards
function OpenPill({ label }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--btn-glass-dark)] py-2 pl-4 pr-3 text-sm font-medium text-white backdrop-blur-md transition-colors group-hover:bg-[var(--btn-glass-dark-hover)] [text-shadow:none]">
      {label}
      <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
    </span>
  )
}

/**
 * A saved corner in brief, the same on the map's panel and in the observed zone's card: its title (the header photo's
 * band when it has one), two lines of its description and up to three of its photos as squares of 48 px (as many of the three as fit beside the pill, measured; the last one shown carries «+N» over it for the rest), and the «Ver mi rincón» pill at the bottom, level with each other, the pill at the right, never moved to another line. The whole of it is one button
 * that opens the corner's dialog, where it is read in full and edited; nothing inside is a control of its own.
 * When its own box is 500 px wide or more (a container query, whatever the page's layout) and it has a header photo, the photo
 * is a column on the left (rounded on its right side) and the text goes beside it; narrower, the band is on top (rounded below).
 * It has no padding of its own around the header: the band runs edge to edge of the card or block that holds it, which
 * must not pad it.
 * `openLabel`: the pill's words when the brief is not of a corner (a point of interest says «Ver punto de interés»). `buttonRef` is for the focus to come back to when the dialog closes.
 */
export function CornerBrief({ corner, toponym = null, onOpen, buttonRef = undefined, compact = false, openLabel = null, forest = null, forestLoading = false }) {
  const { t } = useApp()
  const rows = useSpeciesRows()
  const api = useCornerPhotos(corner.id, corner.photo_count, undefined, corner.updated_at)
  const { status, photos } = api
  const waiting = status === 'idle' || status === 'loading'
  const { hasPhoto, band: hasBand } = headerState(corner, api)
  // No photo (and none on the way): the drawing of the forest around the point stands in for it, so the card is never a bare block
  const fallback = hasBand ? null : forestPicture(forest)
  // The forest of the point arrives after the card: its band is held (pulsing, with the title over it) so the card does not grow when it does
  const waitingForest = !hasBand && !fallback && forestLoading
  const band = hasBand || Boolean(fallback) || waitingForest
  const waitingHeader = (hasBand && !hasPhoto) || waitingForest
  const names = rows.filter(r => corner.species_ids?.includes(r.id)).map(r => r.scientific)
  const extract = corner.notes && !notesAreSpeciesNames(corner.notes, names) ? plainExtract(corner.notes, EXTRACT_MAX) : ''
  // The header is already the band: the thumbnails are the other photos (the corner knows how many before they are read)
  const others = photos.filter(p => !p.is_header)
  const expected = Math.max((corner.photo_count ?? 0) - (corner.has_header ? 1 : 0), 0)
  const total = waiting ? expected : others.length
  const place = placeName(corner, toponym)

  // How many squares fit beside the pill: measured on the row and the pill themselves (ResizeObserver), so the pill never moves to another line
  // and the squares never shrink. Before the first measure (and in a render with no layout) all of them are drawn; the squares' list clips what overflows.
  const rowRef = useRef(null)
  const pillRef = useRef(null)
  const listRef = useRef(null)
  const [fit, setFit] = useState(SHOWN)
  useEffect(() => {
    const row = rowRef.current
    const pill = pillRef.current
    if (!row || !pill || typeof ResizeObserver === 'undefined') return undefined
    const measure = () => {
      const room = row.clientWidth - pill.offsetWidth - ROW_GAP - SAFETY + THUMB_GAP
      setFit(Math.max(0, Math.min(SHOWN, Math.floor(room / (THUMB + THUMB_GAP)))))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(row)
    observer.observe(pill)
    return () => observer.disconnect()
  }, [])
  // The measure is an estimate (fonts, rounding, a card that is still moving): if the list is clipped all the same, one square less, again until
  // it fits. A square is never shown cut.
  useEffect(() => {
    const list = listRef.current
    if (list && list.scrollWidth > list.clientWidth + 0.5) setFit(f => Math.max(0, f - 1))
  })

  if (compact) {
    // The map's panel, where height is scarce: no tags, no description and no thumbnails. The title and the place sit at the top of the
    // header photo (or fill the row, with no photo) and the call to action («Ver rincón») is one pill-shaped glass button, white text and arrow on a
    // single background, at the bottom right (at the right of the row, with no photo).
    const open = <OpenPill label={openLabel ?? t.obsCornerOpenShort} />
    return (
      <div data-testid="corner-brief" className="group relative min-w-0 overflow-hidden rounded-2xl">
        <button
          ref={buttonRef}
          type="button"
          data-testid="corner-action"
          aria-haspopup="dialog"
          onClick={onOpen}
          aria-label={`${corner.name}. ${t.obsCornerOpen}`}
          className="absolute inset-0 z-10 rounded-2xl outline-none transition-colors group-hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cream/60"
        />
        <div className="pointer-events-none">
          {band ? (
            <CornerHeader flush square titleTop plain corner={corner} photos={photos} place={place} pending={waitingHeader} fallback={fallback} overlay={open} />
          ) : (
            <div className="flex items-center justify-between gap-3 p-3">
              <div className="min-w-0 flex-1"><CornerTitle plain corner={corner} place={place} /></div>
              {open}
            </div>
          )}
        </div>
      </div>
    )
  }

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
          ? <div className="cb-media"><CornerHeader flush plain corner={corner} photos={photos} place={place} pending={waitingHeader} fallback={fallback} /></div>
          : <div className="p-4 pb-0"><CornerTitle plain corner={corner} place={place} /></div>}
        <div className="cb-body flex flex-col gap-3 p-4">
          {/* Side by side the title is not over the photo: it opens the column of text (see `.cb-root` in styles.css) */}
          {band && <div className="cb-title-side"><CornerTitle plain corner={corner} place={place} /></div>}
          <LabelTags labels={corner.labels} max={LABELS_SHOWN} size="sm" onGround />
          {extract && <p data-testid="saved-notes" className="line-clamp-2 break-words text-sm text-cream/85">{extract}</p>}
          {/* The thumbnails and the pill share a row, level with each other; the pill never leaves it: the squares that do not fit are not drawn */}
          <div ref={rowRef} className="mt-auto flex items-center justify-between gap-3">
            {total > 0 && (
              <ul ref={listRef} aria-hidden="true" className="flex min-w-0 gap-2 overflow-hidden" data-testid="corner-brief-photos">
                {(waiting ? Array.from({ length: Math.min(total, SHOWN) }, (_, i) => ({ id: `w${i}` })) : others.slice(0, SHOWN)).slice(0, fit).map((p, i, shown) => (
                  <li key={p.id} className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-cream/[0.08] ${waiting ? 'animate-pulse' : ''}`}>
                    {p.thumb_url && <img src={p.thumb_url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />}
                    {/* «+N»: the photos that are not shown, over the last one that is */}
                    {i === shown.length - 1 && total > shown.length && (
                      <span className="absolute inset-0 grid place-items-center bg-black/50 text-sm font-semibold text-white">+{total - shown.length}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <span ref={pillRef} className="ml-auto shrink-0"><OpenPill label={openLabel ?? t.obsCornerOpen} /></span>
          </div>
        </div>
      </div>
    </div>
  )
}
