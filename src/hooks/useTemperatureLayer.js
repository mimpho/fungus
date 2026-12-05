import { useCallback, useEffect, useState } from 'react'
import { LAYER_DATE_DEBOUNCE_MS, useDebouncedValue } from './useDebouncedValue'
import { fetchTemperatureLayer } from '../services/observatoryService'

const IDLE = { status: 'idle', data: null, error: null, key: null }

/**
 * Temperature of the stored cells on `date` (undefined = the last day with data); the answer has the
 * three values, so changing the one shown asks for nothing. `enabled` false = no layer (status 'idle').
 * While another day loads, `data` keeps the previous answer, so the map never goes blank; `status` is
 * 'ready' only when `data` is the answer to what is asked now. A failure drops it. Cancels the request
 * like useRainLayer; `retry()` asks again.
 * Returns { status: 'idle' | 'loading' | 'ready' | 'error', data, error, retry }.
 */
export function useTemperatureLayer({ date, enabled = true } = {}) {
  const [state, setState] = useState(IDLE)
  const [attempt, setAttempt] = useState(0)
  const askedDate = useDebouncedValue(date, LAYER_DATE_DEBOUNCE_MS) // a scrub asks only where it stops
  const key = enabled ? `${date ?? ''}` : null
  const askedKey = enabled ? `${askedDate ?? ''}` : null

  useEffect(() => {
    if (askedKey === null) { setState(IDLE); return undefined }
    const ctrl = new AbortController()
    setState(prev => ({ status: 'loading', data: prev.data, error: null, key: askedKey }))
    fetchTemperatureLayer({ date: askedDate, signal: ctrl.signal })
      .then(data => setState({ status: 'ready', data, error: null, key: askedKey }))
      .catch(error => {
        if (error?.name === 'AbortError') return
        setState({ status: 'error', data: null, error, key: askedKey })
      })
    return () => ctrl.abort()
  }, [askedKey, attempt]) // eslint-disable-line react-hooks/exhaustive-deps -- `key` holds the date

  const retry = useCallback(() => setAttempt(a => a + 1), [])
  const { key: answered, ...rest } = state
  // In the render where what is asked has just changed, the state still describes the previous request
  const status = key === null ? 'idle' : answered === key ? rest.status : 'loading'
  return { status, data: key === null ? null : rest.data, error: status === 'error' ? rest.error : null, retry }
}
