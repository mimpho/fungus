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

import { parseStickerSrc } from './cornerStickers'

export const PHOTO_ALIGNS = ['izq', 'der', 'ancho']
const PHOTO_SRC = /^foto:(\d{1,9})(?:#(izq|der|ancho))?$/

/** `foto:12#izq` → { id: 12, align: 'izq' }; `foto:12` → { id: 12, align: 'ancho' }; anything else → null. */
export function parsePhotoSrc(src) {
  const m = PHOTO_SRC.exec(String(src ?? ''))
  return m ? { id: Number(m[1]), align: m[2] ?? 'ancho' } : null
}

/** react-markdown's `urlTransform`: '' removes the URL (a link becomes plain text, an image disappears). */
export function safeUrl(url, key) {
  if (key === 'src') return PHOTO_SRC.test(url) || parseStickerSrc(url) ? url : ''
  return /^https?:\/\/[^\s]+$/i.test(url) ? url : ''
}

/**
 * Typed notes: a quote whose first line is `[!CONSEJO]`, `[!AVISO]` or `[!PELIGRO]` (GitHub's English names also work:
 * TIP, WARNING, DANGER). `kind` is always the Spanish one; the rest of the line and the lines after it are the note's text.
 */
export const CALLOUT_KINDS = ['consejo', 'aviso', 'peligro']
const CALLOUT_ALIAS = { consejo: 'consejo', tip: 'consejo', aviso: 'aviso', warning: 'aviso', peligro: 'peligro', danger: 'peligro' }
const CALLOUT_MARK = /^\s*\[!(consejo|aviso|peligro|tip|warning|danger)\][ \t]*\n?/i

/** `[!AVISO]\ntexto` → { kind: 'aviso', rest: 'texto' }; a text that does not start with a mark → null. */
export function parseCallout(text) {
  const m = CALLOUT_MARK.exec(String(text ?? ''))
  return m ? { kind: CALLOUT_ALIAS[m[1].toLowerCase()], rest: String(text).slice(m[0].length) } : null
}
