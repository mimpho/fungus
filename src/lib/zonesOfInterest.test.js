import { describe, expect, it } from 'vitest'
import { KINDS, PUBLIC_KIND, kindMeta, kindsFor, pinSvg } from './cornerKinds'
import { buildChanges, buildCreate, formFromSaved } from './savedPoints'
import { differs } from './cornerDraft'

const POINT = { lat: 41.7, lon: 2.4 }
const form = (extra = {}) => ({ name: 'Zone', notes: '', kind: PUBLIC_KIND, species_ids: [], labels: [], is_public: false, ...extra })

describe('the point-of-interest kind', () => {
  it('is a kind, with the red heart pin', () => {
    expect(KINDS).toContain(PUBLIC_KIND)
    expect(kindMeta(PUBLIC_KIND).color).toBe('#c24a63')
    expect(pinSvg(PUBLIC_KIND)).toContain('#c24a63')
    expect(pinSvg(PUBLIC_KIND)).not.toBe(pinSvg('unspecified'))
  })

  it('is offered only to an administrator', () => {
    expect(kindsFor(true)).toContain(PUBLIC_KIND)
    expect(kindsFor(false)).not.toContain(PUBLIC_KIND)
    expect(kindsFor(false)).toHaveLength(KINDS.length - 1)
  })
})

describe('is_public in the form and the requests', () => {
  it('a saved point opens private unless the server says it is public', () => {
    expect(formFromSaved({ kind: 'parking' }).is_public).toBe(false)
    expect(formFromSaved({ kind: PUBLIC_KIND, is_public: true }).is_public).toBe(true)
    expect(formFromSaved(null).is_public).toBe(false)
  })

  it('a new corner sends is_public only when it is true', () => {
    expect(buildCreate(POINT, form())).not.toHaveProperty('is_public')
    expect(buildCreate(POINT, form({ is_public: true }))).toMatchObject({ kind: PUBLIC_KIND, is_public: true })
  })

  it('an edit sends is_public only when it changed', () => {
    const original = { name: 'Zone', notes: null, kind: PUBLIC_KIND, species_ids: [], labels: [], is_public: false }
    expect(buildChanges(original, form())).toEqual({})
    expect(buildChanges(original, form({ is_public: true }))).toEqual({ is_public: true })
    expect(buildChanges({ ...original, is_public: true }, form({ is_public: false }))).toEqual({ is_public: false })
  })

  it('an old draft without is_public is the same as a private one', () => {
    const { is_public, ...old } = form()
    expect(is_public).toBe(false)
    expect(differs(old, form())).toBe(false)
    expect(differs(form({ is_public: true }), form())).toBe(true)
  })
})

describe('zone pins (T5)', () => {
  it('carries the tick only when the user already has the zone as a corner', async () => {
    const { pinSvg } = await import('./cornerKinds')
    expect(pinSvg('point_of_interest')).not.toContain('#4a7c59')
    expect(pinSvg('point_of_interest', { owned: true })).toContain('#4a7c59')
  })

  it('fades a draft', async () => {
    const { pinSvg } = await import('./cornerKinds')
    expect(pinSvg('point_of_interest', { dim: true })).toContain('opacity:.55')
    expect(pinSvg('point_of_interest')).not.toContain('opacity')
  })
})
