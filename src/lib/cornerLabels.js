// =====================================================
// The user's own labels on a corner («etiquetas»; `labels` in the code, because «tags» already means the species tagged on a
// corner and on a photo). Pure functions: no React. The rules are the server's (backend/app/services/saved_points.py):
// a label is kept as written, without edge spaces or a leading «#», in single spaces; two labels that differ only in case,
// accents or spaces are one (they compare by `labelKey`), and the form first used is the one shown.
// =====================================================

export const LABEL_MAX_LEN = 30
export const LABELS_MAX = 10

/** A label as it is kept; may come out empty. */
export const cleanLabel = text => (text ?? '').trim().replace(/^#+/, '').replace(/\s+/g, ' ').trim()

/** What two labels are compared by: no accents, no case, single spaces. */
export const labelKey = text => cleanLabel(text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** The same list without blanks or repeats (the first form stays), in order. */
export function uniqueLabels(list) {
  const seen = new Set()
  const out = []
  for (const raw of list ?? []) {
    const label = cleanLabel(raw)
    const key = labelKey(label)
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(label)
  }
  return out
}

/** True when both lists hold the same labels (by key), whatever the order. */
export function sameLabels(a, b) {
  const ka = uniqueLabels(a).map(labelKey)
  const kb = new Set(uniqueLabels(b).map(labelKey))
  return ka.length === kb.size && ka.every(k => kb.has(k))
}

/**
 * The user's vocabulary from their corners: one entry per key, in the form first used (the oldest corner's), with the number
 * of corners that hold it; the most used first, then alphabetical. `except`: leave that corner out (the one being edited).
 */
export function vocabularyOf(points, { except = null, lang = 'es' } = {}) {
  const found = new Map()
  const oldestFirst = [...(points ?? [])].sort((a, b) => (Date.parse(a.created_at) || 0) - (Date.parse(b.created_at) || 0) || a.id - b.id)
  for (const p of oldestFirst) {
    if (p.id === except) continue
    for (const label of p.labels ?? []) {
      const key = labelKey(label)
      const entry = found.get(key)
      if (entry) entry.count += 1
      else found.set(key, { label, key, count: 1 })
    }
  }
  const collator = new Intl.Collator(lang, { sensitivity: 'base' })
  return [...found.values()].sort((a, b) => b.count - a.count || collator.compare(a.label, b.label))
}

/** The labels the user can still be offered for `text`: the vocabulary's not already on the corner, that contain it. */
export function suggestLabels(vocabulary, current, text) {
  const taken = new Set(current.map(labelKey))
  const q = labelKey(text)
  return vocabulary.filter(v => !taken.has(v.key) && (!q || v.key.includes(q)))
}

/** Adds `text` to `current`: the user's existing spelling if they have one, else as written. Null when it is blank, repeated or over the limits. */
export function addLabel(current, text, vocabulary = []) {
  const label = cleanLabel(text)
  const key = labelKey(label)
  if (!key || label.length > LABEL_MAX_LEN || current.length >= LABELS_MAX) return null
  if (current.some(c => labelKey(c) === key)) return null
  const known = vocabulary.find(v => v.key === key)
  return [...current, known ? known.label : label]
}

/** The list of labels a corner passes when any of `wanted` (keys) is on it; every corner passes with none wanted. */
export const hasAnyLabel = (corner, wantedKeys) => !wantedKeys.length || (corner.labels ?? []).some(l => wantedKeys.includes(labelKey(l)))
