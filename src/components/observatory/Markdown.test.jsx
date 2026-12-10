import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Markdown } from './Markdown'

vi.mock('../../contexts/AppContext', () => ({
  useApp: () => ({ t: { obsPhotoOpen: 'Ver foto {n} de {total}', obsMdCalloutTip: 'Consejo', obsMdCalloutWarning: 'Aviso', obsMdCalloutDanger: 'Peligro' } }),
}))

const html = (text, props = {}) => renderToStaticMarkup(<Markdown text={text} {...props} />)

const PHOTOS = [
  { id: 11, thumb_url: 'https://signed.example/11-thumb.webp', large_url: 'https://signed.example/11-large.webp' },
  { id: 12, thumb_url: 'https://signed.example/12-thumb.webp', large_url: null },
]

describe('Markdown: what it shows', () => {
  it('renders emphasis, lists and titles', () => {
    const out = html('# Título\n\nUn **negrita** y una *cursiva*.\n\n- uno\n- dos\n\n1. a\n2. b')
    expect(out).toContain('<strong')
    expect(out).toContain('negrita</strong>')
    expect(out).toContain('<em')
    expect(out).toContain('<ul')
    expect(out).toContain('<ol')
    expect(out).toContain('<h3')
    expect(out).toContain('Título')
  })

  it('shows nothing for an empty text', () => {
    expect(html('')).toBe('')
    expect(html('   \n ')).toBe('')
    expect(html(null)).toBe('')
  })

  it('keeps each line of a note written before markdown (a single newline is a break)', () => {
    const out = html('línea uno\nlínea dos')
    expect(out).toContain('whitespace-pre-line')
    expect(out).toContain('línea uno\nlínea dos')
  })

  it('does not make a page out of a description: # and ## are as small as ###', () => {
    expect(html('# a\n\n## b')).not.toMatch(/<h1|<h2/)
  })

  it('draws the # title in the serif face and the smaller ones in the sans', () => {
    expect(html('# Título')).toMatch(/<h3[^>]*font-display[^>]*>Título/)
    expect(html('### Título')).not.toContain('font-display')
  })
})

describe('Markdown: hostile text', () => {
  it.each([
    ['a script', 'hola <script>alert(1)</script> adiós', /<script/i],
    ['an event handler', '<b onclick="alert(1)">x</b>', /onclick/i],
    ['an iframe', '<iframe src="https://evil.example"></iframe>', /<iframe/i],
    ['an html image', '<img src=x onerror=alert(1)>', /<img/i],
    ['a style', '<style>body{display:none}</style>', /<style/i],
    ['an html link', '<a href="javascript:alert(1)">x</a>', /javascript/i],
  ])('drops %s', (_name, text, forbidden) => {
    expect(html(text)).not.toMatch(forbidden)
  })

  it.each([
    'javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html;base64,PHNjcmlwdD4=', 'vbscript:msgbox(1)', '//evil.example', '/local', 'file:///etc/passwd',
  ])('turns the link %s into plain text', url => {
    const out = html(`[pulsa](${url})`)
    expect(out).not.toContain('<a')
    expect(out).not.toContain('href')
    expect(out).toContain('pulsa')
  })

  it('does not trust a reference-style or an auto link either', () => {
    expect(html('[x][1]\n\n[1]: javascript:alert(1)')).not.toContain('href')
    expect(html('<javascript:alert(1)>')).not.toContain('href')
  })

  it('opens an http(s) link in a new tab, safely', () => {
    const out = html('[hongos](https://example.com/a?b=1&c=2)')
    expect(out).toContain('href="https://example.com/a?b=1&amp;c=2"')
    expect(out).toContain('target="_blank"')
    expect(out).toContain('rel="noopener noreferrer nofollow"')
  })

  it.each([
    'https://evil.example/pixel.png', 'http://evil.example/pixel.png', 'data:image/png;base64,iVBORw0KGgo=', '//evil.example/p.png', '/assets/x.png',
  ])('shows no image from %s', src => {
    const out = html(`antes ![](${src}) después`, { photos: PHOTOS })
    expect(out).not.toContain('<img')
    expect(out).not.toContain('evil.example')
  })

  it('removes an element that is not on the list but keeps its text', () => {
    const out = html('`código`\n\n~~tachado~~ y <del>x</del>')
    expect(out).not.toMatch(/<code|<del/)
    expect(out).toContain('código')
  })

  it('draws a table', () => {
    const out = html('| Mes | Dato |\n| --- | --- |\n| mayo | bueno |')
    expect(out).toMatch(/<table/)
    expect(out).toContain('<th')
    expect(out).toContain('mayo')
  })

  it('keeps raw HTML and unsafe links out of a table', () => {
    const out = html('| a | b |\n| --- | --- |\n| <b>x</b> | [m](javascript:alert(1)) |')
    expect(out).not.toContain('<b>')
    expect(out).not.toContain('javascript:')
  })
})

describe('Markdown: the «Bloque» (a quote drawn as a card)', () => {
  it('draws a quote as a card with its own class', () => {
    const out = html('antes\n\n> Consejo: **toma un taxi**\n\ndespués')
    expect(out).toMatch(/<blockquote[^>]*corner-note/)
    expect(out).toContain('data-testid="corner-note"')
    expect(out).toContain('<strong')
    expect(out).toContain('antes')
    expect(out).toContain('después')
  })

  it('keeps lists and safe links inside a quote', () => {
    const out = html('> - uno\n> - dos\n>\n> [web](https://example.com)')
    expect(out).toMatch(/<blockquote[\s\S]*<ul[\s\S]*uno[\s\S]*<\/blockquote>/)
    expect(out).toContain('href="https://example.com"')
  })

  it('does not draw the corner\'s photos inside a quote, but does outside it', () => {
    const out = html('> ![](foto:11)\n\n![](foto:12)', { photos: PHOTOS })
    expect(out).not.toContain('data-photo-id="11"')
    expect(out).toContain('data-photo-id="12"')
  })

  it('stays safe inside a quote', () => {
    const out = html('> <script>alert(1)</script> [x](javascript:alert(1)) ![](https://evil.example/p.png)')
    expect(out).not.toMatch(/<script|javascript|<img|evil/i)
  })

  it('a quote inside a quote is one more card, not a way out of the list', () => {
    expect(html('> a\n>\n> > b')).toContain('b')
  })
})

describe('Markdown: separator and the end of the wrap', () => {
  it('draws --- as a rule that also clears the floats', () => {
    const out = html('uno\n\n---\n\ndos')
    expect(out).toContain('<hr')
    expect(out).toContain('clear-both')
  })

  it('a line with only a backslash ends the wrap and draws nothing visible', () => {
    const out = html('![](foto:11#izq)\ntexto\n\n\\\n\ndespués', { photos: PHOTOS })
    expect(out).toContain('data-clear=""')
    expect(out).not.toContain('>\\<')
    expect(out).toContain('después')
  })

  it('a backslash inside a sentence is left alone', () => {
    expect(html('a \\ b')).not.toContain('data-clear')
  })
})

describe('Markdown: the corner\'s own photos', () => {
  it('shows a photo of the list, large version first, full width by default', () => {
    const out = html('texto\n\n![](foto:11)', { photos: PHOTOS })
    expect(out).toContain('src="https://signed.example/11-large.webp"')
    expect(out).toContain('data-align="ancho"')
    expect(out).toContain('data-photo-id="11"')
  })

  it('draws the photo\'s description under it as its caption, and nothing when it has none', () => {
    const photos = [{ ...PHOTOS[0], description: 'Un níscalo bajo el pino' }, PHOTOS[1]]
    expect(html('![](foto:11)', { photos })).toMatch(/data-testid="photo-caption"[^>]*>Un níscalo bajo el pino/)
    expect(html('![](foto:12)', { photos })).not.toContain('photo-caption')
  })

  it('draws the caption as text, never as markup', () => {
    const photos = [{ ...PHOTOS[0], description: '<b onclick="x">hola</b>' }]
    const out = html('![](foto:11)', { photos })
    expect(out).not.toContain('<b ')
    expect(out).toContain('&lt;b')
  })

  it('uses the thumbnail when there is no large one', () => {
    expect(html('![](foto:12)', { photos: PHOTOS })).toContain('src="https://signed.example/12-thumb.webp"')
  })

  it.each([['izq', 'sm:float-left'], ['der', 'sm:float-right'], ['ancho', 'w-full']])('aligns %s', (align, cls) => {
    const out = html(`![](foto:11#${align})`, { photos: PHOTOS })
    expect(out).toContain(`data-align="${align}"`)
    expect(out).toContain(cls)
  })

  it('left and right take half of the column from sm up, full width takes it all', () => {
    expect(html('![](foto:11#izq)', { photos: PHOTOS })).toContain('sm:w-1/2')
    expect(html('![](foto:11#der)', { photos: PHOTOS })).toContain('sm:w-1/2')
    expect(html('![](foto:11)', { photos: PHOTOS })).not.toContain('sm:w-1/2')
  })

  it('shows nothing for a photo that is not in the corner\'s list (deleted, another corner, made up)', () => {
    for (const text of ['![](foto:999)', '![](foto:13)', '![](foto:0)']) {
      expect(html(text, { photos: PHOTOS })).not.toContain('<img')
    }
  })

  it('a photo deleted from the list stops showing, and one of another corner typed by hand never shows, with any alignment', () => {
    const text = 'antes\n\n![](foto:11#izq)\n\n![](foto:12)\n\n![](foto:77#der)\n\ndespués'
    const both = html(text, { photos: PHOTOS })
    expect(both).toContain('data-photo-id="11"')
    expect(both).toContain('data-photo-id="12"')
    expect(both).not.toContain('data-photo-id="77"')
    const afterDelete = html(text, { photos: [PHOTOS[1]] })
    expect(afterDelete).not.toContain('data-photo-id="11"')
    expect(afterDelete).toContain('data-photo-id="12"')
    expect(afterDelete).toContain('antes')
    expect(afterDelete).toContain('después')
    expect(afterDelete).not.toContain('foto:')
  })

  it('shows nothing while the photos are not loaded', () => {
    expect(html('![](foto:11)')).not.toContain('<img')
    expect(html('![](foto:11)', { photos: [] })).not.toContain('<img')
  })

  it('ignores an alignment it does not know', () => {
    expect(html('![](foto:11#centro)', { photos: PHOTOS })).not.toContain('<img')
  })

  it('makes the photo a button that opens the viewer when it can', () => {
    const out = html('![](foto:12)', { photos: PHOTOS, onOpenPhoto: () => {} })
    expect(out).toContain('<button')
    expect(out).toContain('aria-label="Ver foto 2 de 2"')
    expect(html('![](foto:12)', { photos: PHOTOS })).not.toContain('<button')
  })
})

describe('Markdown: typed notes', () => {
  it.each([['CONSEJO', 'consejo', 'Consejo'], ['AVISO', 'aviso', 'Aviso'], ['PELIGRO', 'peligro', 'Peligro']])('draws [!%s] with its title and no mark', (mark, kind, title) => {
    const out = html(`> [!${mark}]\n> Lleva **agua**`)
    expect(out).toContain(`data-callout="${kind}"`)
    expect(out).toContain(title)
    expect(out).toContain('<strong')
    expect(out).not.toContain('[!')
  })

  it('leaves an ordinary quote as it was', () => {
    const out = html('> solo una cita')
    expect(out).toContain('data-testid="corner-note"')
    expect(out).not.toContain('data-callout')
  })

  it('keeps a typed note\'s list and does not draw photos in it', () => {
    const out = html('> [!AVISO]\n>\n> - uno\n> - dos\n>\n> ![](foto:11)', { photos: PHOTOS })
    expect(out).toContain('<ul')
    expect(out).not.toContain('data-photo-id="11"')
  })
})

describe('Markdown: stickers', () => {
  it('draws a sticker of the closed list, beside a title', () => {
    const out = html('## ![](sticker:mapa) Cómo llegar')
    expect(out).toContain('data-sticker="mapa"')
    expect(out).toContain('Cómo llegar')
  })
  it.each(['![](sticker:nope)', '![](sticker:../x)', '![](https://evil.example/a.png)'])('draws nothing for %s', text => {
    const out = html(`a ${text} b`)
    expect(out).not.toContain('data-sticker')
    expect(out).not.toContain('<img')
  })
})
