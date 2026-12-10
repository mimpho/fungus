import { describe, expect, it } from 'vitest'
import { parseCallout, parsePhotoSrc, safeUrl } from './markdownSafe'

describe('safeUrl', () => {
  it.each(['https://example.com/a?b=1', 'http://example.com', 'HTTPS://EXAMPLE.COM'])('keeps the link %s', url => {
    expect(safeUrl(url, 'href')).toBe(url)
  })

  it.each([
    'javascript:alert(1)', 'JaVaScRiPt:alert(1)', ' javascript:alert(1)', 'data:text/html,<script>1</script>',
    'vbscript:x', 'file:///etc/passwd', '//evil.example/x', '/relative', 'mailto:a@b.c', 'tel:123', 'https://', 'http:// x',
  ])('drops the link %s', url => {
    expect(safeUrl(url, 'href')).toBe('')
  })

  it('lets an image through only when it is one of the corner\'s photos', () => {
    expect(safeUrl('foto:12', 'src')).toBe('foto:12')
    expect(safeUrl('foto:12#izq', 'src')).toBe('foto:12#izq')
    for (const bad of ['https://evil.example/x.png', 'http://evil.example/x.png', 'data:image/png;base64,AAAA', 'foto:', 'foto:abc', 'foto:12#x', 'foto:12 ', '/photos/1.jpg', 'foto:1234567890123']) {
      expect(safeUrl(bad, 'src')).toBe('')
    }
  })
})

describe('parsePhotoSrc', () => {
  it('reads the id and the alignment (full width when none)', () => {
    expect(parsePhotoSrc('foto:7')).toEqual({ id: 7, align: 'ancho' })
    expect(parsePhotoSrc('foto:7#izq')).toEqual({ id: 7, align: 'izq' })
    expect(parsePhotoSrc('foto:7#der')).toEqual({ id: 7, align: 'der' })
    expect(parsePhotoSrc('foto:7#ancho')).toEqual({ id: 7, align: 'ancho' })
  })

  it('gives null for anything else', () => {
    for (const bad of [null, undefined, '', 'foto:', 'foto:x', 'foto:7#', 'foto:7#izq#der', 'https://a.b/c.png']) {
      expect(parsePhotoSrc(bad)).toBeNull()
    }
  })
})

describe('parseCallout', () => {
  it.each([['[!AVISO]\ntexto', 'aviso', 'texto'], ['[!consejo] hola', 'consejo', 'hola'], ['[!DANGER]', 'peligro', ''], ['[!TIP]\nx', 'consejo', 'x'], ['[!WARNING]\nx', 'aviso', 'x']])('reads %j', (text, kind, rest) => {
    expect(parseCallout(text)).toEqual({ kind, rest })
  })
  it('is null for anything else', () => {
    expect(parseCallout('texto [!AVISO]')).toBeNull()
    expect(parseCallout('[!OTRO]\nx')).toBeNull()
    expect(parseCallout(null)).toBeNull()
  })
})

describe('stickers', () => {
  it('lets a sticker of the list through as an image, nothing else', () => {
    expect(safeUrl('sticker:ruta', 'src')).toBe('sticker:ruta')
    expect(safeUrl('sticker:otro', 'src')).toBe('')
    expect(safeUrl('sticker:ruta', 'href')).toBe('')
  })
})
