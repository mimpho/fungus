import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { CornerView } from './CornerView'

vi.mock('../../contexts/AppContext', () => ({
  useApp: () => ({ t: new Proxy({}, { get: (_t, key) => String(key) }) }),
}))
vi.mock('../../hooks/useSpeciesRows', () => ({ useSpeciesRows: () => [] }))
vi.mock('./CornerPhotos', () => ({ CornerPhotos: () => null }))
vi.mock('./SpeciesMiniCards', () => ({ SpeciesMiniCards: () => null }))
vi.mock('./BigCta', () => ({ BigCta: () => null }))

const CORNER = { id: 9, name: 'Entre Arbúcies y Espinelves', kind: null, notes: '', species_ids: [], labels: [], photo_count: 0, has_header: false }
const shared = { api: { status: 'ready', photos: [] }, setViewing: () => {} }
const html = (props = {}) => renderToStaticMarkup(
  <CornerView corner={CORNER} saved={{ refresh: () => {} }} shared={shared} {...props} />,
)

describe('CornerView', () => {
  it('draws the title itself when the dialog has no header over it (no photo, no stand-in)', () => {
    expect(html()).toContain('Entre Arbúcies y Espinelves')
    expect(html({ heroShown: false })).toContain('Entre Arbúcies y Espinelves')
  })

  it('leaves the title to the dialog when it draws a header, a photo or the forest\'s stand-in', () => {
    expect(html({ heroShown: true })).not.toContain('Entre Arbúcies y Espinelves')
  })
})
