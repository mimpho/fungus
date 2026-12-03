import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { MarkdownEditor } from './MarkdownEditor'

vi.mock('../../contexts/AppContext', () => ({
  useApp: () => ({
    t: {
      obsMdToolbar: 'Formato', obsMdBold: 'Negrita', obsMdItalic: 'Cursiva', obsMdTitle: 'Título', obsMdUndo: 'Deshacer', obsMdRedo: 'Rehacer', obsMdH1: 'T1', obsMdH2: 'T2', obsMdTable: 'Tabla', obsMdTableCol1: 'A', obsMdTableCol2: 'B', obsMdBullets: 'Lista',
      obsMdNumbers: 'Lista numerada', obsMdLink: 'Enlace', obsMdWrite: 'Escribir', obsMdPreview: 'Vista previa',
      obsMdPreviewEmpty: 'Nada', obsMdPhoto: 'Insertar foto', obsMdClear: 'Seguir debajo', obsMdRule: 'Separador', obsMdPhotoLeft: 'Izq', obsMdPhotoRight: 'Der', obsMdPhotoFull: 'Ancho', obsMdPhotoAlignHint: 'h', obsMdPreviewDouble: 'Doble clic', obsMdPhotoPickTitle: 'Elige', obsMdPhotoPickItem: 'Foto {n} de {total}', obsMdPhotoPickClose: 'Cerrar', obsMdHint: 'Ayuda', obsMdFullscreen: 'Pantalla completa', obsMdExitFullscreen: 'Salir', obsMdLimit: 'Límite {max}', obsPhotoOpen: 'Ver foto {n} de {total}',
    },
  }),
}))

const render = props => renderToStaticMarkup(<MarkdownEditor id="x" onChange={() => {}} fieldClass="field" {...props} />)

describe('MarkdownEditor', () => {
  it('writes in a textarea with the nine format buttons and the two tabs', () => {
    const out = render({ value: 'hola', maxLength: 100 })
    expect(out).toContain('<textarea')
    expect(out).toContain('id="x"')
    for (const label of ['Negrita', 'Cursiva', 'T1', 'T2', 'Título', 'Lista', 'Lista numerada', 'Enlace', 'Tabla', 'Deshacer', 'Rehacer']) {
      expect(out).toContain(`aria-label="${label}"`)
    }
    expect(out).toContain('role="toolbar"')
    expect(out).toMatch(/aria-pressed="true"[^>]*aria-label="Escribir"/)
    expect(out).toContain('aria-label="Vista previa"')
    expect(out).toContain('maxLength="100"')
  })

  it('has the «Insertar foto» button, also for a corner not saved yet (it explains when pressed)', () => {
    expect(render({ value: '', maxLength: 100 })).toContain('aria-label="Insertar foto"')
    expect(render({ value: '', maxLength: 100, photos: [{ id: 1 }] })).toContain('aria-label="Insertar foto"')
  })

  it('keeps the alignment out of the format bar: it is in the photo picker', () => {
    const out = render({ value: '![](foto:1#der)', maxLength: 100, photos: [{ id: 1 }] })
    expect(out).not.toContain('aria-label="Izq"')
    expect(out).not.toContain('aria-label="Der"')
  })

  it('has the buttons for the end of the wrap and the separator', () => {
    const out = render({ value: '', maxLength: 100 })
    expect(out).toContain('aria-label="Seguir debajo"')
    expect(out).toContain('aria-label="Separador"')
  })

  it('has the picker closed until the button is pressed', () => {
    expect(render({ value: '', maxLength: 100, photos: [{ id: 1, thumb_url: 'u' }] })).not.toContain('photo-picker')
  })

  it('has a full screen button', () => {
    expect(render({ value: 'hola', maxLength: 100 })).toContain('aria-label="Pantalla completa"')
  })

  it('always shows the counter', () => {
    expect(render({ value: 'hola', maxLength: 100 })).toContain('4 / 100')
    expect(render({ value: 'x'.repeat(85), maxLength: 100 })).toContain('85 / 100')
  })
})
