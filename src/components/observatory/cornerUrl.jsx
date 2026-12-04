import { createContext, useContext, useEffect, useRef } from 'react'

/**
 * The corner's dialog in the address (`rincon=<id>`, and `editar=1` while it is the form). The page provides
 * `{ initial, consume, write, clear }`; without it (tests, the design-system page) the dialog works as before.
 * The dialog's own state is the truth once it is open: the address only mirrors it (replacing the entry, so the
 * history stays the dialog's own Back steps), and is read once, when the page opens on a link.
 */
export const CornerUrlContext = createContext(null)

/**
 * Called by what hosts the dialog (`mode`, `setMode`) of the saved `corner`:
 * - `restore` (only one host should): a page opened on `?rincon=<this corner>` opens the dialog on it, in the form
 *   when `editar=1`; the link is read once.
 * - the address follows `mode`: 'view' sets `rincon`, 'edit' and 'remove' add `editar` (a refresh while the
 *   confirmation is open comes back to the form), anything else takes them off, but only if this host put them there.
 */
export function useCornerUrl(corner, mode, setMode, { restore = false } = {}) {
  const url = useContext(CornerUrlContext)
  const wrote = useRef(false)
  const id = corner?.id ?? null

  useEffect(() => {
    const wanted = url?.initial
    if (!restore || !wanted || id !== wanted.id) return
    url.consume()
    setMode(wanted.edit ? 'edit' : 'view')
  }, [url, restore, id, setMode])

  useEffect(() => {
    if (!url) return
    if (id != null && (mode === 'view' || mode === 'edit' || mode === 'remove')) {
      url.write({ id, edit: mode !== 'view' })
      wrote.current = true
    } else if (wrote.current) {
      wrote.current = false
      url.clear()
    }
  }, [url, id, mode])
}
