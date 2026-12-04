// =====================================================
// What a corner's description may contain (the text other users read once a corner is public)
//
// CommonMark plus GFM tables (remark-gfm), with a closed list of elements. Raw HTML is dropped, links must be http(s) and
// the only image is the corner's own photo, written ![](foto:<id>) with an optional alignment
// (#izq, #der, #ancho). Any other image or URL gives nothing: a text must not make the page call
// an address of its choice. Used by `components/observatory/Markdown.jsx`.
// =====================================================

/** Elements the description may use; anything else is unwrapped (its text stays). */
export const ALLOWED_ELEMENTS = ['p', 'strong', 'em', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'a', 'br', 'hr', 'blockquote', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td']

/** A paragraph that is only this ends the text wrapped around a half-width photo (and draws nothing). */
export const CLEAR_MARK = '\\'

export const PHOTO_ALIGNS = ['izq', 'der', 'ancho']
const PHOTO_SRC = /^foto:(\d{1,9})(?:#(izq|der|ancho))?$/

/** `foto:12#izq` → { id: 12, align: 'izq' }; `foto:12` → { id: 12, align: 'ancho' }; anything else → null. */
export function parsePhotoSrc(src) {
  const m = PHOTO_SRC.exec(String(src ?? ''))
  return m ? { id: Number(m[1]), align: m[2] ?? 'ancho' } : null
}

/** react-markdown's `urlTransform`: '' removes the URL (a link becomes plain text, an image disappears). */
export function safeUrl(url, key) {
  if (key === 'src') return PHOTO_SRC.test(url) ? url : ''
  return /^https?:\/\/[^\s]+$/i.test(url) ? url : ''
}
