// =====================================================
// Local draft of the edit-corner form (pure: the storage is passed in)
//
// The unsaved state of the form (name, kind, species, labels, notes) is written to the browser's storage a moment after each
// change, under a key per user and corner, so a refresh or a closed tab does not lose it. It is cleared when the form
// saves, when the user discards, and on logout. Photos are not part of it: they act at once.
// A draft stores the form as the corner was when it was written (`base`) so that a corner that changed on the server
// since can be told.
// =====================================================

const PREFIX = 'fungus.corner-draft.'
export const DRAFT_DELAY_MS = 600

export const draftKey = (userId, cornerId) => `${PREFIX}${userId}.${cornerId}`

const FIELDS = ['name', 'kind', 'notes']
// The labels are compared in order and as written (a draft from before the labels existed has none)
const sameList = (a = [], b = []) => a.length === b.length && a.every((x, i) => x === b[i])
const same = (a, b) => FIELDS.every(k => a[k] === b[k])
  && a.species_ids.length === b.species_ids.length
  && a.species_ids.every(id => b.species_ids.includes(id))
  && sameList(a.labels, b.labels)
  && (a.is_public ?? false) === (b.is_public ?? false)

/** True when the form is not what the corner started with. */
export const differs = (form, initial) => !same(form, initial)

const valid = f => !!f && typeof f.name === 'string' && typeof f.notes === 'string' && typeof f.kind === 'string'
  && Array.isArray(f.species_ids) && f.species_ids.every(id => typeof id === 'string')
  && (f.labels === undefined || (Array.isArray(f.labels) && f.labels.every(l => typeof l === 'string')))

/** Writes the draft; a full or unavailable storage is ignored (a draft is a courtesy). */
export function saveDraft(storage, key, form, base, now = Date.now()) {
  try {
    storage.setItem(key, JSON.stringify({ form, base, at: now }))
  } catch { /* quota, private mode */ }
}

/** { form, base, at } or null when there is none or it is not a draft (hand-edited, from another version). */
export function loadDraft(storage, key) {
  try {
    const raw = storage.getItem(key)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!valid(data?.form) || !valid(data?.base) || typeof data.at !== 'number') return null
    return data
  } catch {
    return null
  }
}

export function clearDraft(storage, key) {
  try { storage.removeItem(key) } catch { /* nothing to do */ }
}

/** Every draft of the user (or of everyone, without `userId`): at logout. */
export function clearDrafts(storage, userId = null) {
  try {
    const own = userId == null ? PREFIX : `${PREFIX}${userId}.`
    const keys = []
    for (let i = 0; i < storage.length; i += 1) {
      const k = storage.key(i)
      if (k?.startsWith(own)) keys.push(k)
    }
    keys.forEach(k => storage.removeItem(k))
  } catch { /* nothing to do */ }
}

/**
 * What to offer when the form opens: the draft to restore, and whether the corner changed on the server since it was
 * written. A draft equal to what the corner holds now is worth nothing: it is dropped (null).
 */
export function recover(storage, key, initial) {
  const draft = loadDraft(storage, key)
  if (!draft) return null
  if (!differs(draft.form, initial)) {
    clearDraft(storage, key)
    return null
  }
  return { form: draft.form, at: draft.at, serverChanged: differs(draft.base, initial) }
}
