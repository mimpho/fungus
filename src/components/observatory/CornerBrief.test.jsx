import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { CornerBrief } from './CornerBrief'

let photosState = { status: 'ready', photos: [] }
vi.mock('../../contexts/AppContext', () => ({
  useApp: () => ({ t: { obsCornerOpen: 'Ver mi rincón', obsCornerOpenShort: 'Ver rincón', obsPhotoOpen: 'Ver foto {n} de {total}' } }),
}))
vi.mock('../../hooks/useSpeciesRows', () => ({ useSpeciesRows: () => [{ id: 'esp-001', scientific: 'Boletus edulis' }] }))
vi.mock('../../hooks/useCornerPhotos', () => ({ useCornerPhotos: () => photosState }))

const ph = (id, extra = {}) => ({ id, thumb_url: `https://s/${id}-t.webp`, large_url: `https://s/${id}-l.webp`, is_header: false, ...extra })
const CORNER = { id: 9, name: 'Pinar de la fuente', kind: null, notes: 'Subiendo por la pista **de la derecha** aparece el pinar.', species_ids: ['esp-001'], photo_count: 0, has_header: false }
const html = (corner = {}, state = {}, props = {}) => {
  photosState = { status: 'ready', photos: [], ...state }
  return renderToStaticMarkup(<CornerBrief corner={{ ...CORNER, ...corner }} onOpen={() => {}} {...props} />)
}

describe('CornerBrief', () => {
  it('is one button that opens the corner, with the name and the call to action', () => {
    const out = html()
    expect(out.match(/<button/g)).toHaveLength(1)
    expect(out).toContain('aria-label="Pinar de la fuente. Ver mi rincón"')
    expect(out).toContain('Pinar de la fuente')
  })

  it('has no padding around the header: the band is flush, and a plain title keeps its own', () => {
    const band = html({ photo_count: 1, has_header: true }, { photos: [ph(1, { is_header: true })] })
    expect(band).toContain('data-testid="corner-header"')
    expect(band).not.toContain('rounded-2xl min-h-[9rem]')
    expect(band).not.toMatch(/corner-brief"[^>]*\sp-/)
    expect(html()).toContain('p-4 pb-0')
  })

  it('shows two lines of the description as plain text, with no marks', () => {
    const out = html()
    expect(out).toContain('line-clamp-2')
    expect(out).toContain('de la derecha aparece el pinar.')
    expect(out).not.toContain('**')
  })

  it('shows no tags of mushrooms', () => {
    expect(html()).not.toContain('species-pills')
  })

  it('shows nothing of the description when it is only the species\' names', () => {
    expect(html({ notes: 'Boletus edulis' })).not.toContain('saved-notes')
  })

  it('shows up to three photos and how many more there are', () => {
    const photos = [1, 2, 3, 4, 5].map(i => ph(i))
    const out = html({ photo_count: 5 }, { photos })
    expect(out.match(/<img/g)).toHaveLength(3)
    expect(out).toContain('+2')
  })

  it('shows no photos row for a corner without photos', () => {
    expect(html()).not.toContain('corner-brief-photos')
  })

  it('with a header photo draws the band, and the thumbnails are the other photos', () => {
    const photos = [ph(1, { is_header: true }), ph(2), ph(3)]
    const out = html({ photo_count: 3, has_header: true }, { photos })
    expect(out).toContain('data-testid="corner-header"')
    expect(out).toContain('https://s/1-l.webp')
    expect(out.match(/<img/g)).toHaveLength(3) // the band and two thumbnails
  })

  it('holds the band and the thumbnails\' places while the photos load', () => {
    const out = html({ photo_count: 3, has_header: true }, { status: 'loading', photos: [] })
    expect(out).toContain('data-testid="corner-header"')
    expect(out).toContain('animate-pulse')
    expect(out).not.toContain('<img')
  })

  describe('compact (the map\'s panel)', () => {
    const compact = (corner, state) => html(corner, state, { compact: true })

    it('shows no description and has one button, with the call to action in words', () => {
      const out = compact()
      expect(out).not.toContain('saved-notes')
      expect(out.match(/<button/g)).toHaveLength(1)
      expect(out).toContain('>Ver rincón<')
      expect(out).toContain('aria-label="Pinar de la fuente. Ver mi rincón"')
      expect(out).not.toContain('corner-brief-photos')
    })

    it('shows no thumbnails, whatever the photos', () => {
      const photos = [1, 2, 3, 4].map(i => ph(i))
      const out = compact({ photo_count: 4 }, { photos })
      expect(out).not.toContain('<img')
      expect(out).not.toContain('corner-brief-photos')
    })

    it('with a header photo draws the band and floats the button over it', () => {
      const photos = [ph(1, { is_header: true }), ph(2), ph(3)]
      const out = compact({ photo_count: 3, has_header: true }, { photos })
      expect(out).toContain('data-testid="corner-header"')
      expect(out.match(/<img/g)).toHaveLength(1)
      expect(out).toContain('>Ver rincón<')
    })
  })
})
