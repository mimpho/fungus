// =====================================================
// The browser's Back for overlays (pure, no React)
//
// Every open overlay holds one history entry with the same URL, so that Back closes the top one.
// Entries are interchangeable «Back levels»: what counts is how many overlays are open. So one
// overlay replacing another in the same render touches no history, and several closing at once
// are one jump.
//
// Entries are told apart by React Router's index (`history.state.idx`): a replace keeps it, so the
// page can rewrite its URL while an overlay is open (a new date, another species) and nothing here
// notices. The location state could not be used for that: those replaces drop it.
//
// The adapter does the history work:
//   position()          → { idx, pathname, search, hash, mark } of the current entry
//   push(mark)          → a new entry with the same URL, marked { idx, level }
//   go(n)               → history.go(n)
//   rewrite(from)       → replaces the current entry's URL with `from`'s
//   remember(mark)      → writes the mark on the current entry without a navigation
// =====================================================

export const MARK = '_backClose'

export function createBackStack(history) {
  const open = [] // overlays, in the order they opened: { close: () => void }
  let held = 0 // our history entries below and including the current one, if nothing foreign is on top
  let base = null // index of the entry under the first of ours
  let last = null // the last position seen: what Back just left
  let travelling = null // the go(n) we asked for and have not landed yet: { to, keep }

  const forget = () => { held = 0; base = null }

  /** Brings the history in line with the open overlays. Called after every change, once it has settled. */
  function sync() {
    if (travelling) return
    const here = history.position()
    if (held && here.idx !== base + held) {
      // Something else is on top of our entries (the photo lightbox, a link out of the page)
      if (open.length >= held) return // the overlays are still there: leave it be
      forget() // they closed because the page went elsewhere: going back would undo that move
      last = here
      return
    }
    if (open.length > held) {
      if (!held) base = here.idx
      while (held < open.length) {
        held += 1
        history.push({ idx: base + held, level: held })
      }
      last = history.position()
    } else if (open.length < held) {
      const n = held - open.length
      travelling = { to: base + open.length, keep: true }
      last = here
      history.go(-n)
    }
  }

  /** The current entry changed: a push, a replace or a pop. `popped` = it was a move through the history. */
  function moved(popped) {
    const here = history.position()
    const from = last
    last = here

    if (travelling) {
      if (!popped) return
      const { to, keep } = travelling
      travelling = null
      if (here.idx === to) {
        held = base === null ? 0 : to - base
        if (!held) base = null
        if (keep) keepView(from, here)
        return
      }
      // The user pressed Back while we were on our way: treated below like any other pop
    }

    if (!popped) {
      // A replace on our top entry dropped its mark (the page wrote its URL): put it back, for a reload
      if (held && here.idx === base + held && !here.mark) history.remember({ idx: here.idx, level: held })
      return
    }

    if (held) {
      const left = Math.max(0, Math.min(held, here.idx - base))
      if (left === held) return // a pop above our entries: not ours
      // Back from our top entry to one of ours or to the one right under them: all the same view. Further down it is another
      const sameView = from && from.idx === base + held && here.idx >= base
      held = left
      if (!held) base = null
      // Top first; each one asks its owner to close. One that refuses (busy) stays, and `sync` gives it its entry again
      for (let i = open.length - 1; i >= left; i -= 1) open[i].close()
      if (sameView) keepView(from, here)
      return
    }

    skipStale(here)
  }

  /** The entry under an overlay still has the URL from before it opened: write what the page shows now. */
  function keepView(from, here) {
    if (!from || from.pathname !== here.pathname) return
    if (from.search === here.search && from.hash === here.hash) return
    history.rewrite(from)
    last = { ...here, search: from.search, hash: from.hash }
  }

  /** One of our entries with nothing open on it (Forward after a close, or left behind by a link): jump over it. */
  function skipStale(here) {
    if (!isStale(here)) return
    travelling = { to: here.idx - here.mark.level, keep: false }
    history.go(-here.mark.level)
  }

  const isStale = here => Boolean(here.mark) && here.mark.idx === here.idx && !open.length

  return {
    /** An overlay opened. Returns the function that says it is gone, however it closed. */
    add(overlay) {
      open.push(overlay)
      return () => {
        const i = open.indexOf(overlay)
        if (i >= 0) open.splice(i, 1)
      }
    },
    sync,
    moved,
    /** First look at the page. On a marked entry (a reload with an overlay open) the overlay is gone: so goes its entry. */
    start() {
      const here = history.position()
      last = here
      if (!isStale(here)) return
      travelling = { to: here.idx - here.mark.level, keep: true }
      history.go(-here.mark.level)
    },
    /**
     * The page is about to go elsewhere from inside an overlay (another saved point from the list). True when
     * the current entry is one of ours: the caller then replaces it instead of pushing, so Back has no dead step.
     * With more than one entry held, only the top one is taken over: the caller should not be that deep.
     */
    takeOver() {
      if (!held || history.position().idx !== base + held) return false
      forget()
      return true
    },
    /** For the throwaway check. */
    state: () => ({ held, base, open: open.length, travelling: Boolean(travelling) }),
  }
}
