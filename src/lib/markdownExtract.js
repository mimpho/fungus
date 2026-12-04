// =====================================================
// A short plain-text extract of a markdown description, for the corner's summary (card and map panel)
//
// Only the words: no titles' marks, no emphasis, no lists' marks, no links (their text stays), and nothing
// of what is not text (a quote's `>` mark goes, its words stay): tables, rules, the end-of-wrap mark and the photos placed in the text. Cut at a word
// with «…». Pure; used by `components/observatory/CornerBrief.jsx`.
// =====================================================

const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/

/** The first `max` characters of the description as plain text, cut at a word; `''` when there is no text. */
export function plainExtract(markdown, max = 200) {
  const lines = String(markdown ?? '')
    .split('\n')
    .filter(l => !/^\s*\|/.test(l) && !RULE.test(l) && l.trim() !== '\\')
    .map(l => l
      .replace(/^\s*(?:>\s?)+/, '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/^\s*#{1,6}\s+/, '')
      .replace(/^\s*(?:[-*+]|\d+\.)\s+/, '')
      .replace(/[*`]/g, ''))
  const text = lines.join(' ').replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return `${(space > max * 0.5 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, '')}…`
}
