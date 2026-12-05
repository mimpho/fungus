import { useEffect, useState } from 'react'

/** Wait before a map layer asks for a new day: scrubbing the day bar asks only for where it stops. */
export const LAYER_DATE_DEBOUNCE_MS = 300

/** `value` after it has stopped changing for `ms` (the first value is returned at once). */
export function useDebouncedValue(value, ms = 250) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return debounced
}
