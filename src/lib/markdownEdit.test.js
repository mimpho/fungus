import { describe, expect, it } from 'vitest'
import { callout, insertInline, insertBlock, findImageAt, findImageById, insertPhoto, link, prefixLines, setImageAlign, table, wrap } from './markdownEdit'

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

describe('prefixLines (quote, «Bloque»)', () => {
  it('writes the mark on each line touched, leaving blank lines alone', () => {
    const r = prefixLines(at('uno\ndos\n\ntres', 0, 8), 'quote')
    expect(r.text).toBe('> uno\n> dos\n\ntres')
  })
  it('works on the line of the cursor', () => {
    expect(prefixLines(at('uno\ndos', 5), 'quote').text).toBe('uno\n> dos')
  })
  it('takes the mark off a quote, and turns a list or a title into one', () => {
    expect(prefixLines(at('> a\n> b', 0, 7), 'quote').text).toBe('a\nb')
    expect(prefixLines(at('- a', 0), 'quote').text).toBe('> a')
    expect(prefixLines(at('## a', 0), 'quote').text).toBe('> a')
    expect(prefixLines(at('> a', 0), 'bullet').text).toBe('- a')
  })
  it('is refused when it does not fit', () => {
    const state = at('abc', 0, 3)
    expect(prefixLines(state, 'quote', 4)).toEqual({ ...state, refused: true })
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

describe('insertPhoto', () => {
  it('writes the token on a line of its own and leaves the cursor after it', () => {
    const r = insertPhoto(at('antes\ndespués', 5), 12)
    expect(r.text).toBe('antes\n\n![](foto:12)\n\ndespués')
    expect(r.start).toBe(r.end)
    expect(r.text.slice(0, r.start)).toBe('antes\n\n![](foto:12)')
  })

  it('needs no blank lines at the ends of the text, and keeps the ones already there', () => {
    expect(insertPhoto(at('', 0), 3).text).toBe('![](foto:3)')
    expect(insertPhoto(at('uno\n\n', 5), 3).text).toBe('uno\n\n![](foto:3)')
  })

  it('goes after a selection', () => {
    expect(insertPhoto(at('una seta', 0, 3), 9).text).toBe('una\n\n![](foto:9)\n\n seta')
  })

  it('is refused, with the state unchanged, when it does not fit', () => {
    const state = at('hola', 4)
    const r = insertPhoto(state, 12, 10)
    expect(r.refused).toBe(true)
    expect(r.text).toBe('hola')
    expect(r.start).toBe(4)
    expect(r.end).toBe(4)
  })

  it('fits exactly at the limit', () => {
    const r = insertPhoto(at('', 0), 12, '![](foto:12)'.length)
    expect(r.refused).toBeUndefined()
    expect(r.text).toBe('![](foto:12)')
  })
})

describe('findImageAt / findImageById', () => {
  const text = 'antes\n\n![](foto:12#izq)\n\n![](foto:7)\n'
  it('finds the token on the cursor\'s line, anywhere in it, with its alignment', () => {
    const img = findImageAt(text, text.indexOf('foto:12') + 2)
    expect(img).toMatchObject({ id: 12, align: 'izq' })
    expect(text.slice(img.from, img.to)).toBe('![](foto:12#izq)')
    expect(findImageAt(text, text.indexOf('![](foto:7)'))).toMatchObject({ id: 7, align: 'ancho' })
  })
  it('finds nothing on a line without a token', () => {
    expect(findImageAt(text, 2)).toBeNull()
    expect(findImageAt('![](https://x/y.png)', 3)).toBeNull()
  })
  it('finds a token by its photo id', () => {
    expect(findImageById(text, 7)).toMatchObject({ id: 7 })
    expect(findImageById(text, 99)).toBeNull()
  })
})

describe('setImageAlign', () => {
  const text = 'antes\n\n![](foto:12)\n\ndespués'
  const at12 = text.indexOf('foto:12')
  it('left and right add the suffix, full width takes it off, and the token stays selected', () => {
    const left = setImageAlign(at(text, at12), 'izq')
    expect(left.text).toBe('antes\n\n![](foto:12#izq)\n\ndespués')
    expect(sel(left)).toBe('![](foto:12#izq)')
    const right = setImageAlign(at(left.text, left.start), 'der')
    expect(right.text).toContain('![](foto:12#der)')
    expect(setImageAlign(at(right.text, right.start), 'ancho').text).toBe(text)
  })
  it('does nothing on a line without a photo', () => {
    expect(setImageAlign(at(text, 1), 'izq').text).toBe(text)
  })
  it('is refused when the suffix does not fit', () => {
    const r = setImageAlign(at('![](foto:12)', 3), 'izq', 12)
    expect(r.refused).toBe(true)
    expect(r.text).toBe('![](foto:12)')
  })
})

describe('insertBlock', () => {
  it('puts a rule on its own, with blank lines around it so it never makes the line above a title', () => {
    const r = insertBlock(at('uno\ndos', 3), '---')
    expect(r.text).toBe('uno\n\n---\n\ndos')
    expect(r.text.slice(0, r.start)).toBe('uno\n\n---')
  })
  it('does the same with the end-of-wrap mark, and is refused when it does not fit', () => {
    expect(insertBlock(at('', 0), '\\').text).toBe('\\')
    expect(insertBlock(at('hola', 4), '---', 5).refused).toBe(true)
  })
})

describe('callout (typed notes)', () => {
  it('writes the mark and a placeholder, selected, on lines of its own', () => {
    const r = callout(at('uno', 3), 'aviso', 'Escribe')
    expect(r.text).toBe('uno\n\n> [!AVISO]\n> Escribe')
    expect(sel(r)).toBe('Escribe')
  })
  it('turns the selection into the note, one quoted line per line', () => {
    const r = callout(at('a\nl1\nl2\nb', 2, 7), 'peligro', 'x')
    expect(r.text).toContain('> [!PELIGRO]\n> l1\n> l2')
  })
  it('is refused when it does not fit', () => {
    expect(callout(at('', 0), 'consejo', 'x', 5).refused).toBe(true)
  })
})

describe('insertInline (stickers)', () => {
  it('writes the token at the cursor, with a space when text follows', () => {
    const r = insertInline(at('## Cómo llegar', 3), '![](sticker:mapa)')
    expect(r.text).toBe('## ![](sticker:mapa) Cómo llegar')
    expect(r.text.slice(0, r.start)).toBe('## ![](sticker:mapa) ')
  })
  it('adds no space at the end of the line, and is refused when it does not fit', () => {
    expect(insertInline(at('## ', 3), '![](sticker:ruta)').text).toBe('## ![](sticker:ruta)')
    expect(insertInline(at('abc', 3), '![](sticker:ruta)', 5).refused).toBe(true)
  })
})
