import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fetchCornerPhotos, uploadCornerPhoto, tagCornerPhoto, setCornerPhotoHeader, describeCornerPhoto, deleteCornerPhoto,
} from '../services/observatoryService'

// The same corner's photos can be on screen twice (its card and its dialog): a change made in one is applied
// to the others, because adding, tagging or deleting a photo does not move the corner's `updated_at`
const views = new Map() // cornerId → Set of «apply this change»
function join(cornerId, apply) {
  if (!views.has(cornerId)) views.set(cornerId, new Set())
  views.get(cornerId).add(apply)
  return () => views.get(cornerId)?.delete(apply)
}
const publish = (cornerId, change) => views.get(cornerId)?.forEach(apply => apply(change))

/**
 * The photos of one corner, with the signed URLs the API gave (they expire after an hour, so
 * they are only held while the card is open; an image that fails to load asks for fresh ones
 * once). Nothing is fetched for a corner that has no photos. The three actions keep the list in
 * step with the answer and then call `onChanged` (the corner's own count and species change);
 * they throw the ObservatoryError so that whoever asked can show it. `uploads` goes one file
 * at a time. When `syncKey` changes (the corner was edited: taking a species off the corner takes it
 * off its photos) the list is read again, without the loading state, so an open viewer stays.
 */
export function useCornerPhotos(cornerId, knownCount, onChanged, syncKey) {
  const [state, setState] = useState({ status: 'idle', photos: [], error: null })
  const [busy, setBusy] = useState(false)
  const countRef = useRef(knownCount)
  countRef.current = knownCount
  const changed = useRef(onChanged)
  changed.current = onChanged
  const reloaded = useRef(false)

  useEffect(() => {
    reloaded.current = false
    if (!cornerId || !countRef.current) {
      setState({ status: 'ready', photos: [], error: null })
      return undefined
    }
    const ctrl = new AbortController()
    setState({ status: 'loading', photos: [], error: null })
    fetchCornerPhotos(cornerId, { signal: ctrl.signal })
      .then(photos => setState({ status: 'ready', photos, error: null }))
      .catch(error => {
        if (error?.name === 'AbortError') return
        setState({ status: 'error', photos: [], error })
      })
    return () => ctrl.abort()
  }, [cornerId])

  const firstSync = useRef(true)
  useEffect(() => {
    if (firstSync.current) {
      firstSync.current = false
      return undefined
    }
    if (!cornerId || !countRef.current) return undefined
    const ctrl = new AbortController()
    fetchCornerPhotos(cornerId, { signal: ctrl.signal })
      .then(photos => setState(s => ({ ...s, photos })))
      .catch(() => { /* the list stays as it was */ })
    return () => ctrl.abort()
  }, [cornerId, syncKey])

  useEffect(() => join(cornerId, change => setState(s => ({ ...s, status: 'ready', photos: change(s.photos) }))), [cornerId])

  /** An <img> failed (most likely an expired URL): ask for new ones, once per card opening. */
  const refreshUrls = useCallback(async () => {
    if (reloaded.current || !cornerId) return
    reloaded.current = true
    try {
      const photos = await fetchCornerPhotos(cornerId)
      setState(s => ({ ...s, photos }))
    } catch { /* the broken image stays broken; the next opening tries again */ }
  }, [cornerId])

  const upload = useCallback(async (file, speciesIds = []) => {
    setBusy(true)
    try {
      const photo = await uploadCornerPhoto(cornerId, file, speciesIds)
      publish(cornerId, list => [...list.filter(p => p.id !== photo.id), photo].sort((a, b) => a.position - b.position))
      await changed.current?.()
      return photo
    } finally {
      setBusy(false)
    }
  }, [cornerId])

  const tag = useCallback(async (photoId, speciesIds) => {
    const updated = await tagCornerPhoto(cornerId, photoId, speciesIds)
    publish(cornerId, list => list.map(p => (p.id === photoId ? updated : p)))
    await changed.current?.()
    return updated
  }, [cornerId])

  // Marking one photo unmarks the corner's other (the server does the same): the list is kept in step
  // without asking again. `onChanged` runs because the corner's `has_header` changes with it.
  const setHeader = useCallback(async (photoId, isHeader) => {
    const updated = await setCornerPhotoHeader(cornerId, photoId, isHeader)
    publish(cornerId, list => list.map(p => {
      if (p.id === photoId) return updated
      return isHeader && p.is_header ? { ...p, is_header: false } : p
    }))
    await changed.current?.()
    return updated
  }, [cornerId])

  // The photo's description: kept in the list like the other changes; the corner's own data does not change
  const describe = useCallback(async (photoId, description) => {
    const updated = await describeCornerPhoto(cornerId, photoId, description)
    publish(cornerId, list => list.map(p => (p.id === photoId ? updated : p)))
    return updated
  }, [cornerId])

  const remove = useCallback(async photoId => {
    try {
      await deleteCornerPhoto(cornerId, photoId)
    } catch (error) {
      if (error?.kind !== 'not_found') throw error // already gone: same result
    }
    publish(cornerId, list => list.filter(p => p.id !== photoId))
    await changed.current?.()
  }, [cornerId])

  return { status: state.status, photos: state.photos, error: state.error, busy, upload, tag, setHeader, describe, remove, refreshUrls }
}
