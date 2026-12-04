import { describe, expect, it } from 'vitest'
import { canonicalParams, parseCorner, withCorner } from './observatoryView'

const q = text => new URLSearchParams(text)

describe('the corner\'s dialog in the address', () => {
  it('reads rincon, and editar only as 1', () => {
    expect(parseCorner(q('rincon=12'))).toEqual({ id: 12, edit: false })
    expect(parseCorner(q('rincon=12&editar=1'))).toEqual({ id: 12, edit: true })
    expect(parseCorner(q('rincon=12&editar=yes'))).toEqual({ id: 12, edit: false })
  })

  it.each(['', 'abc', '0', '-3', '1.5', '12abc', '99999999999', ' 4'])('ignores the id %j', id => {
    expect(parseCorner(q(`rincon=${encodeURIComponent(id)}`))).toBeNull()
  })

  it('has no corner without rincon, whatever editar says', () => {
    expect(parseCorner(q('editar=1'))).toBeNull()
  })

  it('sets and removes the two parameters and keeps the rest', () => {
    const base = q('lat=41.7&lon=2.4&seta=boletus')
    expect(withCorner(base, { id: 7, edit: false }).toString()).toBe('lat=41.7&lon=2.4&seta=boletus&rincon=7')
    expect(withCorner(base, { id: 7, edit: true }).toString()).toContain('editar=1')
    const open = q('lat=41.7&rincon=7&editar=1')
    expect(withCorner(open, { id: 7, edit: false }).has('editar')).toBe(false)
    expect(withCorner(open, null).toString()).toBe('lat=41.7')
  })

  it('canonical form: a broken rincon goes, with its editar; a good one stays', () => {
    expect(canonicalParams(q('rincon=abc&editar=1'))?.toString()).toBe('')
    expect(canonicalParams(q('editar=1'))?.toString()).toBe('')
    expect(canonicalParams(q('rincon=7&editar=1'))).toBeNull()
  })
})
