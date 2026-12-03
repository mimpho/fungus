import { describe, expect, it } from 'vitest'
import { link, prefixLines, table, wrap } from './markdownEdit'

const at = (text, from, to = from) => ({ text, start: from, end: to })
const sel = r => r.text.slice(r.start, r.end)

describe('wrap (bold, italic)', () => {
  it('wraps the selection and keeps it selected', () => {
    const r = wrap(at('una seta rara', 4, 8), '**')
    expect(r.text).toBe('una **seta** rara')
    expect(sel(r)).toBe('seta')
  })

  it('writes the placeholder, selected, when nothing is selected', () => {
    const r = wrap(at('ab', 1), '**', '**', 'negrita')
    expect(r.text).toBe('a**negrita**b')
    expect(sel(r)).toBe('negrita')
  })

  it('takes the marks off when the selection sits between them', () => {
    const r = wrap(at('una **seta** rara', 6, 10), '**')
    expect(r.text).toBe('una seta rara')
    expect(sel(r)).toBe('seta')
  })

  it('takes the marks off when the selection includes them', () => {
    const r = wrap(at('una **seta** rara', 4, 12), '**')
    expect(r.text).toBe('una seta rara')
    expect(sel(r)).toBe('seta')
  })

  it('does not take the italic of a bold, nor the bold of an italic', () => {
    const italicOnBold = wrap(at('**seta**', 2, 6), '*')
    expect(italicOnBold.text).toBe('***seta***')
    const boldOnItalic = wrap(at('*seta*', 1, 5), '**')
    expect(boldOnItalic.text).toBe('***seta***')
  })

  it('refuses a result that would not fit', () => {
    const state = at('abcd', 0, 4)
    expect(wrap(state, '**', '**', '', 6)).toEqual({ ...state, refused: true })
    expect(wrap(state, '**', '**', '', 8).text).toBe('**abcd**')
    expect(wrap(state, '**', '**', '', 8).refused).toBeUndefined()
  })
})

describe('prefixLines (lists, title)', () => {
  it('makes a bulleted list of the lines touched and selects them', () => {
    const r = prefixLines(at('uno\ndos\ntres', 1, 6), 'bullet')
    expect(r.text).toBe('- uno\n- dos\ntres')
    expect(sel(r)).toBe('- uno\n- dos')
  })

  it('numbers a list from one and skips blank lines', () => {
    const r = prefixLines(at('a\n\nb\nc', 0, 6), 'number')
    expect(r.text).toBe('1. a\n\n2. b\n3. c')
  })

  it('works on the line of the cursor when nothing is selected', () => {
    expect(prefixLines(at('uno\ndos', 5), 'h3').text).toBe('uno\n### dos')
  })

  it('takes the mark off when every line already has it', () => {
    expect(prefixLines(at('- a\n- b', 0, 7), 'bullet').text).toBe('a\nb')
    expect(prefixLines(at('1. a\n2. b', 0, 9), 'number').text).toBe('a\nb')
    expect(prefixLines(at('### a', 0), 'h3').text).toBe('a')
  })

  it('changes one list into another instead of stacking marks', () => {
    expect(prefixLines(at('- a\n- b', 0, 7), 'number').text).toBe('1. a\n2. b')
    expect(prefixLines(at('## a', 0), 'h3').text).toBe('### a')
    expect(prefixLines(at('### a', 0), 'h1').text).toBe('# a')
  })

  it('does not take the line after a selection that ends at the start of it', () => {
    expect(prefixLines(at('a\nb\nc', 0, 4), 'bullet').text).toBe('- a\n- b\nc')
  })

  it('refuses a result that would not fit', () => {
    const state = at('abc', 0, 3)
    expect(prefixLines(state, 'bullet', 4)).toEqual({ ...state, refused: true })
  })
})

describe('removing marks at the limit', () => {
  it('still works when the text is full: it only gets shorter', () => {
    const full = at('**abcd**', 2, 6)
    expect(wrap(full, '**', '**', '', 8).text).toBe('abcd')
    expect(prefixLines(at('- abc', 0, 5), 'bullet', 5).text).toBe('abc')
  })
})

describe('link', () => {
  it('turns the selection into the text of a link and selects the address', () => {
    const r = link(at('mira esto', 5, 9))
    expect(r.text).toBe('mira [esto](https://)')
    expect(sel(r)).toBe('https://')
  })

  it('writes a link with a placeholder text, selected, when nothing is selected', () => {
    const r = link(at('', 0))
    expect(r.text).toBe('[texto](https://)')
    expect(sel(r)).toBe('texto')
  })

  it('refuses a result that would not fit', () => {
    const state = at('abc', 0, 3)
    expect(link(state, 'texto', 10)).toEqual({ ...state, refused: true })
  })
})

describe('prefixLines (h1, h2)', () => {
  it('writes the mark of its own level', () => {
    expect(prefixLines(at('a', 0), 'h1').text).toBe('# a')
    expect(prefixLines(at('a', 0), 'h2').text).toBe('## a')
  })

  it('takes off only the same level', () => {
    expect(prefixLines(at('## a', 0), 'h2').text).toBe('a')
    expect(prefixLines(at('## a', 0), 'h1').text).toBe('# a')
  })
})

describe('table', () => {
  it('writes a table on its own lines and selects the first header', () => {
    const r = table(at('antes\ndespués', 5), ['Mes', 'Dato'])
    expect(r.text).toBe('antes\n\n| Mes | Dato |\n| --- | --- |\n|  |  |\n\ndespués')
    expect(sel(r)).toBe('Mes')
  })

  it('needs no blank lines at the ends of the text', () => {
    expect(table(at('', 0), ['A', 'B']).text).toBe('| A | B |\n| --- | --- |\n|  |  |')
  })

  it('is refused when it does not fit', () => {
    expect(table(at('', 0), ['A', 'B'], 10).refused).toBe(true)
  })
})
