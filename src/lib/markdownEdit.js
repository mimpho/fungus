// =====================================================
// Editing markdown in a textarea: what the editor's buttons do to the text and the selection
//
// Pure functions over `{ text, start, end }` (the text and the selection, as in a textarea) that
// give the new `{ text, start, end }`. The buttons only write standard markdown into the text, so
// typing the syntax by hand gives the same. A result longer than `max` is refused (the state is
// returned as it was, with `refused: true`, so the editor can say why nothing happened). Used by `components/observatory/MarkdownEditor.jsx`.
// =====================================================

const unchanged = state => ({ text: state.text, start: state.start, end: state.end, refused: true })
const fits = (text, max) => !(max > 0) || text.length <= max

/**
 * Wraps the selection in `before`/`after` (bold, italic), or takes them off when it is already
 * wrapped. With no selection it writes the placeholder between them, selected.
 */
export function wrap({ text, start, end }, before, after = before, placeholder = '', max = 0) {
  const selected = text.slice(start, end)
  const head = text.slice(0, start)
  const tail = text.slice(end)
  // Single `*` must not be mistaken for half of a `**`
  const lone = (str, at, ch) => before.length > 1 || str[at] !== ch
  const outside = head.endsWith(before) && tail.startsWith(after)
    && lone(head, head.length - before.length - 1, before[0]) && lone(tail, after.length, after[0])
  if (outside) {
    return { text: head.slice(0, -before.length) + selected + tail.slice(after.length), start: start - before.length, end: end - before.length }
  }
  const inside = selected.length >= before.length + after.length && selected.startsWith(before) && selected.endsWith(after)
    && lone(selected, before.length, before[0]) && lone(selected, selected.length - after.length - 1, after[0])
  if (inside) {
    const inner = selected.slice(before.length, selected.length - after.length)
    return { text: head + inner + tail, start, end: start + inner.length }
  }
  const body = selected || placeholder
  const next = head + before + body + after + tail
  if (!fits(next, max)) return unchanged({ text, start, end })
  return { text: next, start: start + before.length, end: start + before.length + body.length }
}

const PREFIXES = { bullet: /^[-*+] /, number: /^\d+\. /, h1: /^# /, h2: /^## /, h3: /^### /, quote: /^> / }
const HEADING_MARK = { h1: '# ', h2: '## ', h3: '### ' }
const ANY_PREFIX = /^(?:[-*+] |\d+\. |#{1,6} |> )/

/** The lines the selection touches: where they start and end in the text. */
function lineRange(text, start, end) {
  const from = text.lastIndexOf('\n', start - 1) + 1
  // A selection that ends right at the start of a line does not take that line
  const last = end > start && text[end - 1] === '\n' ? end - 1 : end
  const nl = text.indexOf('\n', last)
  return { from, to: nl === -1 ? text.length : nl }
}

/**
 * Turns the lines of the selection into a bulleted list (`- `), a numbered one (`1. `, `2. `…) or a
 * title (`# `, `## ` or `### `: kinds h1, h2, h3) or a quote (`> `: kind quote, the «Bloque»); takes the mark off when every line already has it, and replaces another list or
 * title mark (so # turns into ## and not into ###: only the same level is taken off). Blank lines are left alone.
 */
export function prefixLines({ text, start, end }, kind, max = 0) {
  const { from, to } = lineRange(text, start, end)
  const lines = text.slice(from, to).split('\n')
  const marked = lines.filter(l => l.trim() !== '')
  const remove = marked.length > 0 && marked.every(l => PREFIXES[kind].test(l))
  let n = 0
  const out = lines.map(line => {
    if (line.trim() === '') return line
    const bare = line.replace(ANY_PREFIX, '')
    if (remove) return bare
    n += 1
    return (kind === 'bullet' ? '- ' : kind === 'number' ? `${n}. ` : kind === 'quote' ? '> ' : HEADING_MARK[kind]) + bare
  })
  const block = out.join('\n')
  const next = text.slice(0, from) + block + text.slice(to)
  if (!fits(next, max)) return unchanged({ text, start, end })
  return { text: next, start: from, end: from + block.length }
}

/** Writes `[text](https://)` around the selection and selects the address, ready to be replaced. With no selection the link text is the one selected. */
export function link({ text, start, end }, placeholder = 'texto', max = 0) {
  const label = text.slice(start, end) || placeholder
  const url = 'https://'
  const next = `${text.slice(0, start)}[${label}](${url})${text.slice(end)}`
  if (!fits(next, max)) return unchanged({ text, start, end })
  if (start === end) return { text: next, start: start + 1, end: start + 1 + label.length }
  const urlStart = start + label.length + 3
  return { text: next, start: urlStart, end: urlStart + url.length }
}

/**
 * Writes a table of two columns and one empty row (GFM syntax) at the cursor, on lines of its own, and selects the
 * first header so it can be typed over. `headers` are the two column names. With a selection, the table goes after it.
 */
export function table({ text, start, end }, headers = ['A', 'B'], max = 0) {
  const head = text.slice(0, end)
  const tail = text.slice(end)
  const before = head === '' || head.endsWith('\n\n') ? '' : head.endsWith('\n') ? '\n' : '\n\n'
  const after = tail === '' || tail.startsWith('\n\n') ? '' : tail.startsWith('\n') ? '\n' : '\n\n'
  const rows = `| ${headers[0]} | ${headers[1]} |\n| --- | --- |\n|  |  |`
  const next = head + before + rows + after + tail
  if (!fits(next, max)) return unchanged({ text, start, end })
  const from = head.length + before.length + 2
  return { text: next, start: from, end: from + headers[0].length }
}

/**
 * Writes the token of a corner's photo (`![](foto:<id>)`, full width unless `align` is `izq` or `der`) at the
 * cursor, on a line of its own, and puts the cursor after it. With a selection the token goes after it, as the table does.
 */
export function insertPhoto({ text, start, end }, photoId, max = 0, align = 'ancho') {
  return insertBlock({ text, start, end }, photoToken(photoId, align), max)
}

/**
 * Writes `block` (a photo token, `---`, `\`) on a line of its own, with a blank line around it (a `---` right under a
 * line of text would make that line a title), after the selection, and puts the cursor after it.
 */
export function insertBlock({ text, start, end }, block, max = 0) {
  const head = text.slice(0, end)
  const tail = text.slice(end)
  const before = head === '' || head.endsWith('\n\n') ? '' : head.endsWith('\n') ? '\n' : '\n\n'
  const after = tail === '' || tail.startsWith('\n\n') ? '' : tail.startsWith('\n') ? '\n' : '\n\n'
  const next = head + before + block + after + tail
  if (!fits(next, max)) return unchanged({ text, start, end })
  const at = head.length + before.length + block.length
  return { text: next, start: at, end: at }
}

/**
 * Writes `token` in the line, replacing the selection, with a space after it when what follows is text (so `## ` +
 * sticker + `Cómo llegar` reads as a title with its picture), and puts the cursor after it.
 */
export function insertInline({ text, start, end }, token, max = 0) {
  const tail = text.slice(end)
  const gap = tail === '' || /^\s/.test(tail) ? '' : ' '
  const next = text.slice(0, start) + token + gap + tail
  if (!fits(next, max)) return unchanged({ text, start, end })
  const at = start + token.length + gap.length
  return { text: next, start: at, end: at }
}

/** `![](foto:12#izq)`; full width has no suffix. */
export const photoToken = (id, align = 'ancho') => `![](foto:${id}${align === 'ancho' ? '' : `#${align}`})`

const PHOTO_TOKEN = /!\[[^\]]*\]\(foto:(\d{1,9})(?:#(izq|der|ancho))?\)/g

/**
 * The photo token on the line of `cursor` (or the first one when it is a selection that spans lines): where it is in the
 * text, its photo id and its alignment (`ancho`, full width, when it has no suffix). `null` when the line has none.
 */
export function findImageAt(text, cursor) {
  const from = text.lastIndexOf('\n', cursor - 1) + 1
  const nl = text.indexOf('\n', cursor)
  const line = text.slice(from, nl === -1 ? text.length : nl)
  PHOTO_TOKEN.lastIndex = 0
  const m = PHOTO_TOKEN.exec(line)
  if (!m) return null
  return { from: from + m.index, to: from + m.index + m[0].length, id: Number(m[1]), align: m[2] ?? 'ancho' }
}

/** The token of photo `id` (the first one) wherever it is in the text, as `findImageAt` gives it; `null` if there is none. */
export function findImageById(text, id) {
  PHOTO_TOKEN.lastIndex = 0
  for (const m of text.matchAll(PHOTO_TOKEN)) {
    if (Number(m[1]) === id) return { from: m.index, to: m.index + m[0].length, id, align: m[2] ?? 'ancho' }
  }
  return null
}

/**
 * Sets the alignment of the photo token on the cursor's line: `izq` and `der` (half the width, to the left or the
 * right, the text around it), `ancho` (full width: no suffix). The token ends up selected. Without a token on the
 * line the state comes back unchanged (not refused: there was nothing to do). With `id` the token is for that photo (the picker changes both).
 */
export function setImageAlign({ text, start, end }, align, max = 0, id = null) {
  const img = findImageAt(text, start)
  if (!img) return { text, start, end }
  const token = photoToken(id ?? img.id, align)
  const next = text.slice(0, img.from) + token + text.slice(img.to)
  if (!fits(next, max)) return unchanged({ text, start, end })
  return { text: next, start: img.from, end: img.from + token.length }
}

/**
 * A typed note (`> [!AVISO]` and the text on the lines under it, each with its `> `) on lines of its own. The selected
 * lines become the note's text; with no selection `placeholder` is written and selected so it can be typed over.
 */
export function callout({ text, start, end }, kind, placeholder = '', max = 0) {
  const chosen = text.slice(start, end).trim() || placeholder
  const body = chosen.split('\n').map(line => `> ${line}`.trimEnd()).join('\n')
  const block = `> [!${kind.toUpperCase()}]\n${body}`
  const head = text.slice(0, start)
  const tail = text.slice(end)
  const before = head === '' || head.endsWith('\n\n') ? '' : head.endsWith('\n') ? '\n' : '\n\n'
  const after = tail === '' || tail.startsWith('\n\n') ? '' : tail.startsWith('\n') ? '\n' : '\n\n'
  const next = head + before + block + after + tail
  if (!fits(next, max)) return unchanged({ text, start, end })
  const from = head.length + before.length + `> [!${kind.toUpperCase()}]\n> `.length
  return { text: next, start: from, end: from + (chosen.includes('\n') ? chosen.length + (chosen.split('\n').length - 1) * 2 : chosen.length) }
}
