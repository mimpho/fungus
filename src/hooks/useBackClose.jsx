import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { MARK, createBackStack } from '../lib/backStack'

const BackCloseContext = createContext(null)

/**
 * The one place that moves the history for the overlays (`lib/backStack.js` says how). It goes once,
 * around the routes: it has to outlive the pages whose overlays it follows.
 */
export function BackCloseProvider({ children }) {
  const location = useLocation()
  const navigationType = useNavigationType()
  const navigate = useNavigate()
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate
  const [tick, setTick] = useState(0)
  const bump = useCallback(() => setTick(n => n + 1), [])

  const [stack] = useState(() => {
    // The browser's address, not the router's location: it is what the history holds at this moment
    const to = from => ({ pathname: from.pathname, search: from.search, hash: from.hash })
    const position = () => {
      const { state } = window.history
      const { pathname, search, hash } = window.location
      return { idx: state?.idx ?? 0, pathname, search, hash, mark: state?.usr?.[MARK] ?? null }
    }
    return createBackStack({
      position,
      push: mark => navigateRef.current(to(window.location), { state: { [MARK]: mark } }),
      go: n => navigateRef.current(n),
      rewrite: from => navigateRef.current(to(from), { replace: true, state: window.history.state?.usr ?? null }),
      // Written straight on the entry: same address, same router key and index, only the mark is added
      remember: mark => window.history.replaceState({ ...window.history.state, usr: { ...window.history.state?.usr, [MARK]: mark } }, ''),
    })
  })

  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    stack.start()
  }, [stack])

  const seen = useRef(location)
  useEffect(() => {
    if (seen.current === location) return
    seen.current = location
    stack.moved(navigationType === 'POP')
    bump()
  }, [location, navigationType, stack, bump])

  // Runs after the effects of everything inside: by now the overlays that opened or closed in this render have said so
  useEffect(() => { stack.sync() }, [tick, stack])

  const api = useMemo(() => ({
    add(overlay) {
      const remove = stack.add(overlay)
      bump()
      return () => { remove(); bump() }
    },
    takeOver: () => stack.takeOver(),
  }), [stack, bump])

  return <BackCloseContext.Provider value={api}>{children}</BackCloseContext.Provider>
}

/**
 * While `open`, the browser's Back (and the phone's back gesture) closes this overlay and nothing
 * else: it calls `onClose`. Closing it any other way needs nothing more than `open` turning false
 * (or the component going away). Overlays stack in the order they open.
 * `onClose` may refuse by leaving the overlay open: it keeps its turn.
 */
export function useBackClose(open, onClose) {
  const api = useContext(BackCloseContext)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    if (!open || !api) return undefined
    return api.add({ close: () => closeRef.current?.() })
  }, [open, api])
}

/**
 * True around the dialogs whose Back goes through `useBackClose` (the zone's corner): what opens over them (the
 * photo viewer, a species' card) then takes its turn too. The same pieces elsewhere (the map's point panel)
 * stay as they were.
 */
export const BackCloseScope = createContext(false)

/** `useBackClose` for a piece that only takes part inside a `BackCloseScope`. */
export function useScopedBackClose(open, onClose) {
  const scoped = useContext(BackCloseScope)
  useBackClose(scoped && open, onClose)
}

/** `takeOver()` for a move to another view made from inside an overlay: true = replace the entry, do not push. */
export function useBackTakeOver() {
  const api = useContext(BackCloseContext)
  return useCallback(() => api?.takeOver() ?? false, [api])
}
