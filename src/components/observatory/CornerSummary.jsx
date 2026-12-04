export { SCROLL_THIN } from './scrollStyles'


/** True when the notes are only the names of the corner's species, which the cards already show. */
export function notesAreSpeciesNames(notes, names) {
  const parts = (notes ?? '').split(/[,;\n]/).map(x => x.trim().toLowerCase()).filter(Boolean)
  const known = new Set(names.filter(Boolean).map(x => x.toLowerCase()))
  return parts.length > 0 && parts.every(x => known.has(x))
}

/**
 * What a corner saved with little in it can still be given, the most important first: `'notes'` (no description, or only
 * the species' names) and `'photo'` (no photos). Each is an empty spot of the corner's view that opens the form on it.
 */
export function emptySpots(corner, speciesNames = []) {
  const hasNotes = !!corner.notes?.trim() && !notesAreSpeciesNames(corner.notes, speciesNames)
  return [...(hasNotes ? [] : ['notes']), ...((corner.photo_count ?? 0) > 0 ? [] : ['photo'])]
}
