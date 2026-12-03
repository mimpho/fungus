import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { CornerHeader, headerPhoto } from './CornerHeader'

vi.mock('../../contexts/AppContext', () => ({
  useApp: () => ({ t: { obsPhotoOpen: 'Ver foto {n} de {total}', obsKindFavorite: 'Favorito' } }),
}))

const PHOTOS = [
  { id: 1, thumb_url: 'https://s/1-t.webp', large_url: 'https://s/1-l.webp', is_header: false },
  { id: 2, thumb_url: 'https://s/2-t.webp', large_url: null, is_header: true },
]
const CORNER = { id: 9, name: 'Pinar de la fuente', kind: null }
const html = props => renderToStaticMarkup(<CornerHeader corner={CORNER} photos={PHOTOS} {...props} />)

describe('headerPhoto', () => {
  it('is the marked photo, or null', () => {
    expect(headerPhoto(PHOTOS).id).toBe(2)
    expect(headerPhoto([PHOTOS[0]])).toBeNull()
    expect(headerPhoto([])).toBeNull()
    expect(headerPhoto(null)).toBeNull()
  })
})

describe('CornerHeader', () => {
  it('draws the marked photo with the corner\'s name over it', () => {
    const out = html()
    expect(out).toContain('src="https://s/2-t.webp"')
    expect(out).not.toContain('1-l.webp')
    expect(out).toContain('Pinar de la fuente')
    expect(out).toContain('data-testid="saved-badge"')
  })

  it('draws nothing without a header photo (the corner keeps its plain title) or while the photos are not there', () => {
    expect(html({ photos: [PHOTOS[0]] })).toBe('')
    expect(html({ photos: [] })).toBe('')
    expect(html({ photos: null })).toBe('')
  })

  it('holds its place while the photos load, when the corner already says it has a header', () => {
    const out = html({ photos: [], pending: true, place: 'Serra de Prades' })
    expect(out).toContain('data-testid="corner-header"')
    expect(out).toContain('animate-pulse')
    expect(out).toContain('Pinar de la fuente')
    expect(out).toContain('Serra de Prades')
    expect(out).not.toContain('<img')
    expect(out).not.toContain('<button')
  })

  it('does not pulse once the photo is there, even if it was pending', () => {
    const out = html({ pending: true })
    expect(out).toContain('src="https://s/2-t.webp"')
    expect(out).not.toContain('animate-pulse')
  })

  it('shows the place under the name when there is one', () => {
    expect(html({ place: 'Serra de Prades' })).toContain('Serra de Prades')
    expect(html()).not.toContain('saved-place')
  })

  it('opens the viewer on the header photo\'s own place in the list when it can', () => {
    const out = html({ onOpen: () => {} })
    expect(out).toContain('<button')
    expect(out).toContain('aria-label="Ver foto 2 de 2"')
    expect(html()).not.toContain('<button')
  })
})
