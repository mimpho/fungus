import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { LabelTag, LabelTags } from './LabelTags'

vi.mock('../../contexts/AppContext', () => ({
  useApp: () => ({ t: { obsLabels: 'Etiquetas', obsLabelRemove: 'Quitar la etiqueta {name}', obsLabelOpen: 'Ver mis rincones con la etiqueta {name}' } }),
}))

describe('LabelTags', () => {
  it('draws nothing for no labels', () => {
    expect(renderToStaticMarkup(<LabelTags labels={[]} />)).toBe('')
    expect(renderToStaticMarkup(<LabelTags labels={undefined} />)).toBe('')
  })

  it('draws each label as a tag with its text', () => {
    const out = renderToStaticMarkup(<LabelTags labels={['pinar', 'cerca de casa']} />)
    expect(out.match(/data-testid="label-tag"/g)).toHaveLength(2)
    expect(out).toContain('cerca de casa')
    expect(out).toContain('aria-label="Etiquetas"')
  })

  it('shows the first ones and «+N» for the rest in a summary', () => {
    const out = renderToStaticMarkup(<LabelTags labels={['a', 'b', 'c', 'd']} max={2} size="sm" />)
    expect(out.match(/data-testid="label-tag"/g)).toHaveLength(2)
    expect(out).toContain('+2')
    expect(renderToStaticMarkup(<LabelTags labels={['a', 'b']} max={2} />)).not.toContain('label-more')
  })

  it('has a × with its own name only when it can be removed', () => {
    expect(renderToStaticMarkup(<ul><LabelTag label="pinar" /></ul>)).not.toContain('<button')
    const out = renderToStaticMarkup(<ul><LabelTag label="pinar" onRemove={() => {}} /></ul>)
    expect(out).toContain('aria-label="Quitar la etiqueta pinar"')
  })

  it('is a button that names what it opens only when it can be selected', () => {
    expect(renderToStaticMarkup(<LabelTags labels={['pinar']} />)).not.toContain('<button')
    const out = renderToStaticMarkup(<LabelTags labels={['pinar', 'casa']} onSelect={() => {}} />)
    expect(out.match(/<button/g)).toHaveLength(2)
    expect(out).toContain('aria-label="Ver mis rincones con la etiqueta pinar"')
  })
})
