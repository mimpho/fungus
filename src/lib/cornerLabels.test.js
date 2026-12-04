import { describe, expect, it } from 'vitest'
import { addLabel, cleanLabel, hasAnyLabel, labelKey, sameLabels, suggestLabels, uniqueLabels, vocabularyOf } from './cornerLabels'
import { applyCornerFilters } from './cornerFilters'
import { buildChanges, buildCreate, formFromSaved } from './savedPoints'

describe('cleanLabel and labelKey', () => {
  it('trims, drops the leading hash and joins spaces', () => {
    expect(cleanLabel('  #cerca   de casa ')).toBe('cerca de casa')
    expect(cleanLabel(' # ')).toBe('')
    expect(cleanLabel(null)).toBe('')
  })
  it('compares without case, accents or extra spaces', () => {
    expect(labelKey('Pinar')).toBe(labelKey('pínar'))
    expect(labelKey('Fageda  del Montseny')).toBe(labelKey('fageda del montseny'))
    expect(labelKey('pinar')).not.toBe(labelKey('pinares'))
  })
})

describe('uniqueLabels and sameLabels', () => {
  it('keeps the first form, once per key, in order', () => {
    expect(uniqueLabels(['Pinar', 'pínar', ' ', 'casa'])).toEqual(['Pinar', 'casa'])
  })
  it('ignores order and case', () => {
    expect(sameLabels(['a', 'B'], ['b', 'A'])).toBe(true)
    expect(sameLabels(['a'], ['a', 'b'])).toBe(false)
  })
})

const POINTS = [
  { id: 2, created_at: '2026-11-02T00:00:00Z', labels: ['pinar', 'casa'] },
  { id: 1, created_at: '2026-11-01T00:00:00Z', labels: ['Pinar'] },
  { id: 3, created_at: '2026-11-03T00:00:00Z', labels: ['Alto', 'PINAR'] },
  { id: 4, created_at: '2026-11-04T00:00:00Z' },
]

describe('vocabularyOf', () => {
  it('counts corners per key, shows the oldest form, most used first then alphabetical', () => {
    expect(vocabularyOf(POINTS).map(v => [v.label, v.count])).toEqual([['Pinar', 3], ['Alto', 1], ['casa', 1]])
  })
  it('can leave out the corner being edited, so it can change a spelling', () => {
    const v = vocabularyOf(POINTS, { except: 1 })
    expect(v.find(x => x.key === 'pinar').label).toBe('pinar')
  })
})

describe('suggestLabels and addLabel', () => {
  const vocabulary = vocabularyOf(POINTS)
  it('suggests what contains the text and is not already on the corner', () => {
    expect(suggestLabels(vocabulary, ['casa'], '').map(v => v.label)).toEqual(['Pinar', 'Alto'])
    expect(suggestLabels(vocabulary, [], 'PÍN').map(v => v.label)).toEqual(['Pinar'])
  })
  it('adds with the spelling the user already has', () => {
    expect(addLabel([], 'pínar', vocabulary)).toEqual(['Pinar'])
    expect(addLabel(['a'], ' #nueva ', vocabulary)).toEqual(['a', 'nueva'])
  })
  it('refuses blank, repeated, too long and too many', () => {
    expect(addLabel([], '  ', vocabulary)).toBeNull()
    expect(addLabel(['Pinar'], 'pinar', vocabulary)).toBeNull()
    expect(addLabel([], 'a'.repeat(31), vocabulary)).toBeNull()
    expect(addLabel(['a'].concat(Array.from({ length: 9 }, (_, i) => `x${i}`)), 'otra', vocabulary)).toBeNull()
  })
})

describe('the filter of «Mis rincones»', () => {
  const infoOf = () => null
  const ids = labels => applyCornerFilters(POINTS, infoOf, { labels, sort: 'alfa' }).map(p => p.id).sort()
  it('lets everything through with none ticked', () => {
    expect(ids([])).toEqual([1, 2, 3, 4])
  })
  it('is OR inside the labels', () => {
    expect(ids(['casa', 'alto'])).toEqual([2, 3])
    expect(ids(['pinar'])).toEqual([1, 2, 3])
  })
  it('is AND with the other filters', () => {
    const out = applyCornerFilters(
      [{ id: 1, name: 'A', kind: 'prospect', labels: ['x'] }, { id: 2, name: 'B', kind: 'parking', labels: ['x'] }],
      infoOf, { labels: ['x'], kinds: ['prospect'] },
    )
    expect(out.map(p => p.id)).toEqual([1])
  })
  it('hasAnyLabel reads comparison keys', () => {
    expect(hasAnyLabel({ labels: ['Pínar'] }, ['pinar'])).toBe(true)
    expect(hasAnyLabel({}, ['pinar'])).toBe(false)
  })
})

describe('the form and the API', () => {
  const corner = { id: 1, name: 'N', notes: null, kind: 'unspecified', species_ids: [], labels: ['Pinar', 'casa'] }
  it('starts from the corner\'s labels, or none', () => {
    expect(formFromSaved(corner).labels).toEqual(['Pinar', 'casa'])
    expect(formFromSaved(null).labels).toEqual([])
  })
  it('sends labels on create only when there are some', () => {
    const point = { lat: 1, lon: 2 }
    expect(buildCreate(point, { ...formFromSaved(null), labels: [] })).not.toHaveProperty('labels')
    expect(buildCreate(point, { ...formFromSaved(null), labels: [' #a ', 'A', 'b'] }).labels).toEqual(['a', 'b'])
  })
  it('sends labels on update only when they changed (a new order counts, new case alone does not)', () => {
    const form = formFromSaved(corner)
    expect(buildChanges(corner, form)).toEqual({})
    expect(buildChanges(corner, { ...form, labels: ['casa', 'Pinar'] })).toEqual({ labels: ['casa', 'Pinar'] })
    expect(buildChanges(corner, { ...form, labels: ['Pinar', 'casa', 'nueva'] }).labels).toEqual(['Pinar', 'casa', 'nueva'])
    expect(buildChanges(corner, { ...form, labels: [] })).toEqual({ labels: [] })
  })
})
