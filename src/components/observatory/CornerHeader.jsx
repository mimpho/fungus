import { useApp } from '../../contexts/AppContext'
import { DEFAULT_KIND, kindMeta, pinSvg } from '../../lib/cornerKinds'

/** The photo marked as the corner's header (at most one), or `null`. */
export const headerPhoto = photos => (photos ?? []).find(p => p.is_header) ?? null

/**
 * The top of a saved corner that has a header photo: the photo as a low wide band (21:9, never lower than 9 rem) with
 * the corner's pin, kind and name over its bottom edge, on a dark gradient so the text reads on a light photo too.
 * The band grows with a long name (the gradient with it). The place's own name, when there is one, goes under the
 * title. The photo is a button that opens the viewer on the header photo (`onOpen(index)`); `onImageError` asks for
 * fresh signed URLs. `overlay`: something floating at the bottom right of the band (the map's panel puts its «Ver rincón» button there); `titleTop`: the title at the top, on a scrim that fades downwards, leaving the bottom free for the overlay; `square`: with `flush`, no rounded bottom (the band is the whole card). `badge`: a small tag at the top left (the administrator's «Publicado» / «Privado»). `action`: a button at the bottom right, level with the title (the map's «Observar zona»). `plain`: without the pin and the kind (the summary card). `flush`: the band of the summary card, edge to edge of its card (the card clips it). `bleed`: the band of the corner's dialog, edge to edge of the window (taller; rounded at the bottom, and at the top from `sm` up, like the species' sheet's hero), as the species' sheet has its hero. The corner says it has a header before its photos are read (`has_header`): with `pending` the band
 * is drawn already, its place held with the title over a pulsing background, so nothing jumps when the photo arrives.
 * With no header photo and not pending nothing is drawn: `CornerDetails` keeps its plain title.
 */
export function CornerHeader({ corner, photos, place = null, onOpen = null, onImageError = undefined, pending = false, bleed = false, flush = false, action = null, plain = false, square = false, overlay = null, titleTop = false, badge = null, fallback = null }) {
  const { t } = useApp()
  const photo = headerPhoto(photos)
  const url = photo && (photo.large_url || photo.thumb_url)
  if (!url && !pending && !fallback) return null
  const index = url ? photos.findIndex(p => p.id === photo.id) : -1
  const image = url && <img src={url} alt="" decoding="async" onError={onImageError} className="absolute inset-0 h-full w-full object-cover" />
  // No photo: the header of the old static zones for the forest around the point (public/assets/images/zones/<forest>.webp)
  const drawing = !url && !pending && fallback && (
    <img data-testid="corner-header-fallback" src={`/assets/images/zones/${fallback}.webp`} alt="" aria-hidden="true" decoding="async" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
  )
  return (
    <div data-testid="corner-header" className={`relative flex ${titleTop ? 'items-start' : 'items-end'} overflow-hidden bg-cream/[0.08] hero-on-image ${bleed ? 'min-h-[12rem] aspect-[16/9] sm:aspect-[2/1] rounded-b-2xl sm:rounded-2xl' : flush ? `cb-band w-full min-h-[9rem] aspect-[21/9] ${square ? '' : 'rounded-b-2xl'}` : 'min-h-[9rem] aspect-[21/9] rounded-2xl'} ${url || drawing ? '' : 'animate-pulse'}`}>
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
      {drawing}
      {overlay && <div className="pointer-events-none absolute bottom-4 right-4">{overlay}</div>}
      {badge && <div className="pointer-events-none absolute left-4 top-4 z-10">{badge}</div>}
      {/* The scrim covers the band from the bottom and is as tall as the text needs: the band is taller with a long name */}
      <div aria-hidden="true" className={`cb-band-scrim pointer-events-none absolute inset-x-0 ${titleTop ? 'top-0 bottom-[30%]' : 'bottom-0 top-[18%]'}`} style={{ background: `linear-gradient(to ${titleTop ? 'bottom' : 'top'}, rgba(0,0,0,${drawing ? 0.5 : 0.72}), rgba(0,0,0,${drawing ? 0.26 : 0.42}) 55%, rgba(0,0,0,0))` }} />
      <div className={`cb-band-text pointer-events-none relative flex w-full min-w-0 justify-between gap-3 ${titleTop ? 'items-start pb-16 pt-4' : 'items-end pb-3 pt-10'} ${bleed ? 'px-6 pb-4' : 'px-4'}`}>
        <div className="flex min-w-0 items-center gap-3">
        {!plain && <span aria-hidden="true" className="shrink-0 [&>svg]:w-[26px] [&>svg]:h-[33px] [&>svg]:!filter-none" dangerouslySetInnerHTML={{ __html: pinSvg(corner.kind) }} />}
        <div className="min-w-0">
          {!plain && corner.kind && corner.kind !== DEFAULT_KIND && (
            <p className="text-[11px] uppercase tracking-[1.4px] font-medium text-cream">{t[kindMeta(corner.kind).labelKey]}</p>
          )}
          <h3 data-testid="saved-badge" className={`font-display font-semibold leading-[0.95] text-cream break-words ${bleed ? 'text-3xl' : 'text-xl'}`}>{corner.name}</h3>
          {place && <p data-testid="saved-place" className="mt-1.5 text-sm text-cream/90 break-words">{place}</p>}
        </div>
        </div>
        {action && <div className="pointer-events-auto shrink-0">{action}</div>}
      </div>
    </div>
  )
}

/** The place's own name, to show under the corner's when it is another one; `null` when it is the same or there is none. */
export function placeName(corner, toponym) {
  const same = x => x && corner.name?.trim().toLowerCase() === x.trim().toLowerCase()
  return toponym && !same(toponym.name) && !same(toponym.label) ? (toponym.label ?? toponym.name) : null
}

/**
 * The corner's pin, kind and name (and the place's under them): the title of a corner with no header photo, the same
 * block that goes over the band of one that has it.
 */
export function CornerTitle({ corner, place = null, action = null, plain = false }) {
  const { t } = useApp()
  return (
    <div className="flex items-end justify-between gap-3 min-w-0">
    <div className="flex items-center gap-3 min-w-0">
      {!plain && <span aria-hidden="true" className="shrink-0 [&>svg]:w-[26px] [&>svg]:h-[33px] [&>svg]:!filter-none" dangerouslySetInnerHTML={{ __html: pinSvg(corner.kind) }} />}
      <div className="min-w-0">
        {!plain && corner.kind && corner.kind !== DEFAULT_KIND && (
          <p className="text-[11px] uppercase tracking-[1.4px] font-medium text-cream/90">{t[kindMeta(corner.kind).labelKey]}</p>
        )}
        <h3 data-testid="saved-badge" className="font-display text-xl font-semibold leading-[1.05] text-cream break-words">{corner.name}</h3>
        {place && <p data-testid="saved-place" className="mt-1.5 text-sm text-cream/85 break-words">{place}</p>}
      </div>
    </div>
    {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

/** The call to action over a header or beside a title: the corner's dialog opened from the map offers to observe the zone. */
export function CornerAction({ label, onClick }) {
  return (
    <button
      type="button"
      data-testid="corner-observe"
      onClick={onClick}
      className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg text-sm font-medium bg-[var(--nav-active)] hover:brightness-110 text-white transition-all outline-none focus-visible:ring-2 focus-visible:ring-white/70 [text-shadow:none]"
    >
      {label}
    </button>
  )
}

/**
 * Whether the corner has a header band to draw: with the photo in hand, or (`pending`) because the corner says it has
 * one and its photos are not read yet. `api` is what `useCornerPhotos` returns.
 */
export function headerState(corner, api) {
  const hasPhoto = !!headerPhoto(api.photos)
  const pending = !hasPhoto && !!corner.has_header && (api.status === 'idle' || api.status === 'loading')
  return { hasPhoto, pending, band: hasPhoto || pending }
}
