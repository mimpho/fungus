import { useEffect, useState } from 'react'

/**
 * Moves the focus into a dialog when it opens and gives it back when it closes, to what had it (the button that
 * opened it). `ref` is the dialog's element, which must be focusable (`tabIndex={-1}`); a field inside that has
 * already taken the focus keeps it. If what had it is gone (a deleted photo's thumbnail), the focus goes to the
 * Observatory's dialog left on top. If something else has taken the focus by the time it closes, it stays there.
 */
export function useDialogFocus(ref) {
  // Read while rendering: by the time of the effects a field inside may have taken the focus
  const [opener] = useState(() => document.activeElement)
  useEffect(() => {
    const node = ref.current
    if (node && !node.contains(document.activeElement)) node.focus({ preventScroll: true })
    return () => {
      const now = document.activeElement
      if (now && now !== document.body && !node?.contains(now)) return
      if (opener && opener !== document.body && opener.isConnected) {
        opener.focus({ preventScroll: true })
        return
      }
      const left = [...document.querySelectorAll('[data-obs-dialog]')].filter(el => el !== node)
      left[left.length - 1]?.focus({ preventScroll: true })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}
