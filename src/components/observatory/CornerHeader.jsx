import { useApp } from '../../contexts/AppContext'
import { DEFAULT_KIND, kindMeta, pinSvg } from '../../lib/cornerKinds'

/** The photo marked as the corner's header (at most one), or `null`. */
export const headerPhoto = photos => (photos ?? []).find(p => p.is_header) ?? null

/**
 * The top of a saved corner that has a header photo: the photo as a low wide band (21:9, never lower than 9 rem) with
 * the corner's pin, kind and name over its bottom edge, on a dark gradient so the text reads on a light photo too.
 * The band grows with a long name (the gradient with it). The place's own name, when there is one, goes under the
 * title. The photo is a button that opens the viewer on the header photo (`onOpen(index)`); `onImageError` asks for
 * fresh signed URLs. The corner says it has a header before its photos are read (`has_header`): with `pending` the band
 * is drawn already, its place held with the title over a pulsing background, so nothing jumps when the photo arrives.
 * With no header photo and not pending nothing is drawn: `CornerDetails` keeps its plain title.
 */
export function CornerHeader({ corner, photos, place = null, onOpen = null, onImageError = undefined, pending = false }) {
  const { t } = useApp()
  const photo = headerPhoto(photos)
  const url = photo && (photo.large_url || photo.thumb_url)
  if (!url && !pending) return null
  const index = url ? photos.findIndex(p => p.id === photo.id) : -1
  const image = url && <img src={url} alt="" decoding="async" onError={onImageError} className="absolute inset-0 h-full w-full object-cover" />
  return (
    <div data-testid="corner-header" className={`relative flex min-h-[9rem] aspect-[21/9] items-end overflow-hidden rounded-2xl bg-cream/[0.08] hero-on-image ${url ? '' : 'animate-pulse'}`}>
      {url && onOpen ? (
        <button
          type="button"
          onClick={() => onOpen(index)}
          aria-haspopup="dialog"
          aria-label={t.obsPhotoOpen.replace('{n}', index + 1).replace('{total}', photos.length)}
          className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cream/70"
        >
          {image}
        </button>
      ) : image}
      {/* The scrim covers the band from the bottom and is as tall as the text needs: the band is taller with a long name */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 top-[18%]" style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.72), rgba(0,0,0,0.42) 55%, rgba(0,0,0,0))' }} />
      <div className="pointer-events-none relative flex min-w-0 items-center gap-3 px-4 pb-3 pt-10">
        <span aria-hidden="true" className="shrink-0 [&>svg]:w-[26px] [&>svg]:h-[33px] [&>svg]:!filter-none" dangerouslySetInnerHTML={{ __html: pinSvg(corner.kind) }} />
        <div className="min-w-0">
          {corner.kind && corner.kind !== DEFAULT_KIND && (
            <p className="text-[11px] uppercase tracking-[1.4px] font-medium text-cream">{t[kindMeta(corner.kind).labelKey]}</p>
          )}
          <h3 data-testid="saved-badge" className="text-lg font-semibold leading-tight text-cream break-words">{corner.name}</h3>
          {place && <p data-testid="saved-place" className="text-sm text-cream/90 break-words">{place}</p>}
        </div>
      </div>
    </div>
  )
}
