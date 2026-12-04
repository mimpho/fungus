import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { PhotoPicker } from './PhotoPicker'

vi.mock('../../contexts/AppContext', () => ({
  useApp: () => ({
    t: {
      obsMdPhotoPickTitle: 'Elige', obsMdPhotoPickItem: 'Foto {n} de {total}', obsMdPhotoPickClose: 'Cerrar',
      obsMdPhotoLeft: 'Izq', obsMdPhotoRight: 'Der', obsMdPhotoFull: 'Ancho', obsMdPhotoAlign: 'Colocación', obsMdPhotoInsert: 'Insertar', obsMdPhotoApply: 'Aplicar', obsMdPhotoCaption: 'Pie de la foto {n}', obsMdPhotoCaptionPlaceholder: 'Pie de foto', obsMdPhotoCaptionError: 'Error',
    },
  }),
}))

const PHOTOS = [{ id: 5, thumb_url: 'https://s/5.webp' }, { id: 9, thumb_url: 'https://s/9.webp' }]
const render = props => renderToStaticMarkup(<PhotoPicker photos={PHOTOS} onPick={() => {}} onClose={() => {}} {...props} />)

describe('PhotoPicker', () => {
  it('has one button per photo of the corner, each with its thumbnail and its place in the list', () => {
    const out = render()
    expect(out).toContain('data-photo="5"')
    expect(out).toContain('data-photo="9"')
    expect(out).toContain('aria-label="Foto 2 de 2"')
    expect(out).toContain('src="https://s/9.webp"')
    expect(out).toContain('aria-label="Cerrar"')
  })

  it('starts with nothing chosen, full width on, and «Insertar» off', () => {
    const out = render()
    expect(out).toMatch(/aria-pressed="true"[^>]*aria-label="Ancho"/)
    expect(out).toMatch(/aria-pressed="false"[^>]*aria-label="Izq"/)
    expect(out).toMatch(/aria-pressed="false"[^>]*aria-label="Der"/)
    expect(out).toMatch(/<button[^>]*disabled=""[^>]*>Insertar<\/button>/)
  })

  it('with a photo of the text under the cursor starts with it and its alignment, and says «Aplicar»', () => {
    const out = render({ current: { id: 9, align: 'der' } })
    expect(out).toMatch(/aria-pressed="true"[^>]*aria-label="Foto 2 de 2"/)
    expect(out).toMatch(/aria-pressed="true"[^>]*aria-label="Der"/)
    expect(out).toMatch(/<button(?![^>]*disabled="")[^>]*>Aplicar<\/button>/)
  })

  it('has a line for the description under each photo only when it can save it, with the one it has', () => {
    const photos = [{ id: 5, thumb_url: 'u', description: 'Bajo el pino' }, { id: 9, thumb_url: 'v', description: null }]
    const withLines = render({ photos, onDescribe: () => {} })
    expect(withLines.match(/<input/g)).toHaveLength(2)
    expect(withLines).toContain('value="Bajo el pino"')
    expect(withLines).toContain('aria-label="Pie de la foto 2"')
    expect(render({ photos })).not.toContain('<input')
  })
})
