import { describe, expect, it } from 'vitest'
import { plainExtract } from './markdownExtract'

describe('plainExtract', () => {
  it('is the text without the marks of titles, emphasis, lists and links', () => {
    expect(plainExtract('## Cómo llegar\n\nUna **seta** muy *rara*.\n\n- uno\n- dos\n\n[el mapa](https://x.org)'))
      .toBe('Cómo llegar Una seta muy rara. uno dos el mapa')
  })

  it('leaves out tables, rules, the end-of-wrap mark and the photos placed in the text', () => {
    const text = 'antes\n\n![](foto:12#izq)\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\n---\n\n\\\n\ndespués'
    expect(plainExtract(text)).toBe('antes después')
  })

  it('is empty when there is no text', () => {
    expect(plainExtract('')).toBe('')
    expect(plainExtract(null)).toBe('')
    expect(plainExtract('![](foto:1)\n\n---')).toBe('')
  })

  it('cuts at a word with an ellipsis and never goes over the limit by more than the ellipsis', () => {
    const out = plainExtract('uno dos tres cuatro cinco seis siete', 16)
    expect(out).toBe('uno dos tres…')
    expect(out.length).toBeLessThanOrEqual(17)
  })

  it('does not cut a short text', () => {
    expect(plainExtract('corto', 50)).toBe('corto')
  })

  it('reads a quote as plain text, without its mark', () => {
    expect(plainExtract('Ruta\n\n> Consejo: toma un **taxi**\n> desde Boí')).toBe('Ruta Consejo: toma un taxi desde Boí')
  })
})
