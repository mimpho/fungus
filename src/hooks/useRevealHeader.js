import { useEffect, useRef, useState } from 'react'

/**
 * A header that leaves with the scroll and comes back as soon as the page goes up (the site's, and the observed
 * zone's). Two phases:
 *   - Phase 1 (scroll ≤ header height): it goes up with the content, as if it were part of it (no transition).
 *     Scrolling up it stays visible until its natural place catches up, so it does not jump.
 *   - Phase 2 (further down): hidden going down, back with a short slide going up. While a field has the focus
 *     it does not move (the phone's keyboard scrolls the page by itself).
 * `target` is what scrolls: `window` or an element (null until it exists). `heightRef` holds the header's height.
 * Returns { offset, transition, over }: the translateY in px (0 … −height), the CSS transition that goes with
 * it, and whether the header is away from its place at the top, so over content.
 */
export function useRevealHeader(target, heightRef) {
  const offsetRef = useRef(0)
  const transitionRef = useRef('none') // 'none' during the natural scroll, animated when it comes back
  const [offset, setOffset] = useState(0)
  // Its own state: back at the very top the offset may not change
  const [over, setOver] = useState(false)

  useEffect(() => {
    if (!target) return undefined
    const scrollY = () => (target === window ? window.scrollY : target.scrollTop)
    let lastY = scrollY()
    let inputActive = false
    const isField = el => el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'
    const onFocusIn = e => { if (isField(e.target)) inputActive = true }
    const onFocusOut = e => { if (isField(e.target)) inputActive = false }
    const move = (next, transition) => {
      transitionRef.current = transition
      offsetRef.current = next
      setOffset(next)
    }

    const handler = () => {
      const y = scrollY()
      const h = heightRef.current

      // ── Phase 1: scroll within the header's height ───────────────────────
      if (y <= h) {
        const natural = -y
        const next = y - lastY >= 0 ? natural : Math.max(natural, offsetRef.current)
        move(next, 'none')
        setOver(y + next > 1)
        lastY = y
        return
      }

      // ── Phase 2: beyond the header ───────────────────────────────────────
      const delta = y - lastY
      if (Math.abs(delta) < 4) return
      if (inputActive) { lastY = y; return }
      lastY = y
      setOver(true)

      if (delta < 0) move(0, 'transform 0.25s ease')
      else if (offsetRef.current !== -h) move(-h, 'transform 0.25s ease')
    }

    target.addEventListener('scroll', handler, { passive: true })
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    return () => {
      target.removeEventListener('scroll', handler)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
    }
  }, [target, heightRef])

  return { offset, transition: transitionRef.current, over }
}
