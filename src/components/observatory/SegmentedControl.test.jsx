import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SegmentedControl } from './SegmentedControl'

const OPTIONS = [{ value: false, label: 'Privada' }, { value: true, label: 'Pública'}]

describe('SegmentedControl', () => {
  it('is a radio group with its name and one radio per option', () => {
    const out = renderToStaticMarkup(<SegmentedControl label="Visibilidad" value={false} onChange={() => {}} options={OPTIONS} />)
    expect(out).toContain('role="radiogroup"')
    expect(out).toContain('aria-label="Visibilidad"')
    expect(out.match(/type="radio"/g)).toHaveLength(2)
  })

  it('has only the chosen option checked', () => {
    const on = renderToStaticMarkup(<SegmentedControl label="V" value onChange={() => {}} options={OPTIONS} />)
    expect(on.match(/checked=""/g)).toHaveLength(1)
    expect(on.match(/<input[^>]*checked=""[^>]*>/)[0]).toContain('value="true"')
  })

  it('paints the chosen option olive, whichever it is, and only that one', () => {
    for (const value of [true, false]) {
      const out = renderToStaticMarkup(<SegmentedControl label="V" value={value} onChange={() => {}} options={OPTIONS} />)
      expect(out.match(/bg-bar/g)).toHaveLength(1)
    }
  })
})
