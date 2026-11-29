import { useEffect, useRef } from 'react'
import { isDialogAbove } from '../ObsModal'

/**
 * Esc for the zone's sheet and side panel while `active`. It listens on the document, before the page's own
 * Esc (on the window), which would close the zone. A dialog on top, or a search field with text to clear,
 * takes the key first.
 */
export function useZoneEscape(active, onEscape) {
  const cb = useRef(onEscape)
  cb.current = onEscape
  useEffect(() => {
    if (!active) return undefined
    const onKey = e => {
      if (e.key !== 'Escape' || isDialogAbove() || document.querySelector('[data-obs-dialog]')) return
      e.stopPropagation()
      if (e.target?.type === 'search' && e.target.value) return
      cb.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [active])
}
