import { beforeEach, describe, expect, it } from 'vitest'
import { clearDraft, clearDrafts, differs, draftKey, loadDraft, recover, saveDraft } from './cornerDraft'

function memory() {
  const data = new Map()
  return {
    get length() { return data.size },
    key: i => [...data.keys()][i] ?? null,
    getItem: k => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)) },
    removeItem: k => { data.delete(k) },
  }
}

const base = { name: 'Rec', kind: 'setal', notes: 'a', species_ids: ['b1'] }
const typed = { ...base, notes: 'a escrito sin guardar' }
let storage
beforeEach(() => { storage = memory() })

describe('cornerDraft', () => {
  it('keys by user and corner', () => {
    expect(draftKey(3, 25)).not.toBe(draftKey(4, 25))
    expect(draftKey(3, 25)).not.toBe(draftKey(3, 26))
  })

  it('compares the labels in order and as written, and a draft without them is still a draft', () => {
    expect(differs({ ...base, labels: ['a', 'b'] }, { ...base, labels: ['b', 'a'] })).toBe(true)
    expect(differs({ ...base, labels: ['a'] }, { ...base, labels: ['a'] })).toBe(false)
    expect(differs(base, { ...base, labels: [] })).toBe(false)
    saveDraft(storage, 'k', base, base)
    expect(loadDraft(storage, 'k')).not.toBeNull()
    saveDraft(storage, 'k', { ...base, labels: [1] }, base)
    expect(loadDraft(storage, 'k')).toBeNull()
  })

  it('compares forms whatever the order of the species', () => {
    expect(differs({ ...base, species_ids: ['a', 'b'] }, { ...base, species_ids: ['b', 'a'] })).toBe(false)
    expect(differs({ ...base, notes: 'x' }, base)).toBe(true)
    expect(differs({ ...base, species_ids: [] }, base)).toBe(true)
  })

  it('saves and loads a draft', () => {
    saveDraft(storage, 'k', typed, base, 1000)
    expect(loadDraft(storage, 'k')).toEqual({ form: typed, base, at: 1000 })
  })

  it.each(['not json', '{}', '{"form":1}', JSON.stringify({ form: { name: 1 }, base, at: 1 }), JSON.stringify({ form: typed, base, at: 'x' })])('ignores a broken draft: %s', raw => {
    storage.setItem('k', raw)
    expect(loadDraft(storage, 'k')).toBeNull()
  })

  it('offers a draft that differs, and says the corner changed on the server when its base is not what it holds now', () => {
    saveDraft(storage, 'k', typed, base, 5)
    expect(recover(storage, 'k', base)).toEqual({ form: typed, at: 5, serverChanged: false })
    expect(recover(storage, 'k', { ...base, name: 'Otro' })).toMatchObject({ serverChanged: true })
  })

  it('drops a draft equal to what the corner holds', () => {
    saveDraft(storage, 'k', base, base)
    expect(recover(storage, 'k', base)).toBeNull()
    expect(storage.getItem('k')).toBeNull()
  })

  it('clears one draft, or all of a user\'s and no one else\'s', () => {
    saveDraft(storage, draftKey(1, 10), typed, base)
    saveDraft(storage, draftKey(1, 11), typed, base)
    saveDraft(storage, draftKey(2, 10), typed, base)
    storage.setItem('other', 'x')
    clearDraft(storage, draftKey(1, 10))
    expect(storage.getItem(draftKey(1, 10))).toBeNull()
    clearDrafts(storage, 1)
    expect(storage.getItem(draftKey(1, 11))).toBeNull()
    expect(storage.getItem(draftKey(2, 10))).not.toBeNull()
    expect(storage.getItem('other')).toBe('x')
  })

  it('does not throw when the storage does', () => {
    const broken = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') }, removeItem: () => { throw new Error('x') }, length: 0, key: () => null }
    expect(() => saveDraft(broken, 'k', typed, base)).not.toThrow()
    expect(loadDraft(broken, 'k')).toBeNull()
    expect(() => clearDraft(broken, 'k')).not.toThrow()
    expect(() => clearDrafts(broken)).not.toThrow()
  })
})
