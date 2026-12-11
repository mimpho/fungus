// The kind colours and CREAM are hex on purpose: they build Leaflet marker SVG strings (commented exceptions of the colour tokens, T5).
// =====================================================
// Corner kinds — the closed, manual «tipo» of a saved point («rincón»)
//
// The codes are the API's (backend/app/services/saved_points.py KINDS). The kind is never
// computed; the only help is `suggestKind`. Colours are literal hex: the pins are drawn by
// Leaflet outside React's DOM, where CSS variables do not reach (memory/gotchas.md).
// =====================================================

export const KINDS = ['unspecified', 'mushroom_site', 'prospect', 'parking', 'point_of_interest']
export const DEFAULT_KIND = 'unspecified'
/** The kind of a zone of interest: the only one that can be public, and only an administrator can give it (the server says 403 to anyone else). */
export const PUBLIC_KIND = 'point_of_interest'
/** The kinds a user can choose: the point of interest is the administrator's. */
export const kindsFor = isAdmin => (isAdmin ? KINDS : KINDS.filter(k => k !== PUBLIC_KIND))
/** Tagged species per corner: the API's own limit (SPECIES_MAX). */
export const SPECIES_MAX = 50
/** Photos per corner: the API's own limit (corner_photos_max_per_corner). */
export const PHOTOS_MAX = 15
/** The longest description of a photo (its caption); the same number as the server's. */
export const PHOTO_DESCRIPTION_MAX = 300

const CREAM = '#f4ebe1'

export const KIND_META = {
  unspecified:   { labelKey: 'obsKindUnspecified', hintKey: 'obsKindUnspecifiedHint', color: '#c4a06b' },
  mushroom_site: { labelKey: 'obsKindMushroomSite', hintKey: 'obsKindMushroomSiteHint', color: '#4a7c59' },
  prospect:      { labelKey: 'obsKindProspect', hintKey: 'obsKindProspectHint', color: '#b9712f' },
  parking:       { labelKey: 'obsKindParking', hintKey: 'obsKindParkingHint', color: '#4f86b3' },
  point_of_interest: { labelKey: 'obsKindPointOfInterest', hintKey: 'obsKindPointOfInterestHint', color: '#c24a63' },
}

export const kindMeta = kind => KIND_META[kind] ?? KIND_META[DEFAULT_KIND]

// Small drawing inside the pin's head (centre 15,14), cream on the kind's colour
const GLYPH = {
  unspecified: `<circle cx="15" cy="14" r="4" fill="${CREAM}"/>`,
  mushroom_site: `<path d="M8 15a7 6.2 0 0 1 14 0z" fill="${CREAM}"/><rect x="13" y="15" width="4" height="5" rx="1" fill="${CREAM}"/>`,
  prospect: `<path d="M11.5 7.5v13" stroke="${CREAM}" stroke-width="1.8" stroke-linecap="round"/><path d="M11.5 8h8.5l-2.2 3 2.2 3h-8.5z" fill="${CREAM}"/>`,
  point_of_interest: `<path d="M15 20.2 9.4 14.4a3.5 3.5 0 0 1 5-5L15 10l.6-.6a3.5 3.5 0 0 1 5 5z" fill="${CREAM}"/>`,
  parking: `<text x="15" y="18.6" text-anchor="middle" font-size="12.5" font-weight="700" font-family="Arial,Helvetica,sans-serif" fill="${CREAM}">P</text>`,
}

/**
 * The pin as an SVG string (30×38, tip at the bottom centre). Static markup: no user text in it.
 * `dim`: a draft (the administrator's private point of interest) is drawn faded. `owned`: a zone the user already has as a
 * corner carries an olive disc with a tick at its top right.
 */
export function pinSvg(kind, { dim = false, owned = false } = {}) {
  const { color } = kindMeta(kind)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="38" viewBox="0 0 30 38" aria-hidden="true" style="overflow:visible;filter:drop-shadow(0 1px 2px rgba(0,0,0,.65));${dim ? 'opacity:.55' : ''}">`
    + `<path d="M15 36.5C15 36.5 2.5 23.5 2.5 14.2a12.5 12.5 0 0 1 25 0c0 9.3-12.5 22.3-12.5 22.3z" fill="${color}" stroke="${CREAM}" stroke-width="2"/>`
    + (GLYPH[kind] ?? GLYPH[DEFAULT_KIND])
    + (owned
      ? `<circle cx="26" cy="6" r="6.5" fill="#4a7c59" stroke="${CREAM}" stroke-width="1.6"/><path d="M23 6.2l2.2 2.2 4-4.4" fill="none" stroke="${CREAM}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
      : '')
    + '</svg>'
  )
}

/**
 * Soft help in the form: a mushroom tagged on a corner that is «unspecified» or «prospect»
 * probably is a mushroom site. Returns the kind to offer, or null. Never applied by itself.
 */
export function suggestKind(kind, speciesIds) {
  if ((speciesIds?.length ?? 0) > 0 && (kind === 'unspecified' || kind === 'prospect')) return 'mushroom_site'
  return null
}
