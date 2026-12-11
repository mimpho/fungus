import { useCallback, useEffect, useState } from 'react'
import {
  fetchSavedPoints, fetchSavedPoint, fetchPointsOfInterest, createSavedPoint, updateSavedPoint, deleteSavedPoint,
} from '../services/observatoryService'
import { findSaved } from '../lib/savedPoints'
import { CATALONIA_BOUNDS } from '../lib/catalonia'

// The public zones are 10–15 points: one request for the whole of Catalonia, not one per view
const WHOLE_MAP = { west: CATALONIA_BOUNDS.lon[0], south: CATALONIA_BOUNDS.lat[0], east: CATALONIA_BOUNDS.lon[1], north: CATALONIA_BOUNDS.lat[1] }

/**
 * The user's saved points, and the public zones of interest (`zones`, which are not corners: the list, the count and the
 * limits never include them). Loaded once when the session is open; the actions throw the ObservatoryError so that the
 * form that asked can show it, and keep both lists in step with what the API answered (no second fetch): a row that comes
 * back public goes to `zones`, one that comes back private to `points`, whichever list it was in.
 */
export function useSavedPoints(enabled) {
  const [state, setState] = useState({ status: 'idle', points: [], error: null })
  const [zonesState, setZonesState] = useState({ status: 'idle', zones: [], error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled) {
      setState({ status: 'idle', points: [], error: null })
      return undefined
    }
    const ctrl = new AbortController()
    setState(s => ({ ...s, status: 'loading', error: null }))
    fetchSavedPoints({ signal: ctrl.signal })
      .then(points => setState({ status: 'ready', points, error: null }))
      .catch(error => {
        if (error?.name === 'AbortError') return
        setState({ status: 'error', points: [], error })
      })
    return () => ctrl.abort()
  }, [enabled, attempt])

  // The zones are read by every signed-in user; a failure only leaves the layer empty (the corners do not wait for them)
  useEffect(() => {
    if (!enabled) {
      setZonesState({ status: 'idle', zones: [], error: null })
      return undefined
    }
    const ctrl = new AbortController()
    setZonesState(z => ({ ...z, status: 'loading' }))
    fetchPointsOfInterest(WHOLE_MAP, { signal: ctrl.signal })
      .then(zones => setZonesState({ status: 'ready', zones, error: null }))
      .catch(error => {
        if (error?.name === 'AbortError') return
        setZonesState({ status: 'error', zones: [], error })
      })
    return () => ctrl.abort()
  }, [enabled, attempt])

  // A row has come back from the API: it lives in the list its visibility says, and in no other
  const place = useCallback(row => {
    setState(s => {
      const rest = s.points.filter(p => p.id !== row.id)
      return { ...s, points: row.is_public ? rest : (rest.length === s.points.length ? [...rest, row] : s.points.map(p => (p.id === row.id ? row : p))) }
    })
    setZonesState(z => {
      const rest = z.zones.filter(p => p.id !== row.id)
      return { ...z, zones: row.is_public ? [...rest, row] : rest }
    })
  }, [])

  const add = useCallback(async input => {
    const created = await createSavedPoint(input)
    place(created)
    return created
  }, [place])

  const update = useCallback(async (id, changes) => {
    const updated = await updateSavedPoint(id, changes)
    place(updated)
    return updated
  }, [place])

  const remove = useCallback(async id => {
    try {
      await deleteSavedPoint(id)
    } catch (error) {
      if (error?.kind !== 'not_found') throw error // already gone: same result
    }
    setState(s => ({ ...s, points: s.points.filter(p => p.id !== id) }))
    setZonesState(z => ({ ...z, zones: z.zones.filter(p => p.id !== id) }))
  }, [])

  // Reads one corner again (its photo count and species change when a photo is added or tagged)
  const refresh = useCallback(async id => {
    const fresh = await fetchSavedPoint(id)
    place(fresh)
    return fresh
  }, [place])

  const find = useCallback(point => findSaved(state.points, point), [state.points])
  const findZone = useCallback(point => findSaved(zonesState.zones, point), [zonesState.zones])
  const reload = useCallback(() => setAttempt(a => a + 1), [])

  return { status: state.status, points: state.points, error: state.error, add, update, remove, refresh, find, reload, zones: zonesState.zones, zonesStatus: zonesState.status, zonesError: zonesState.error, findZone }
}
