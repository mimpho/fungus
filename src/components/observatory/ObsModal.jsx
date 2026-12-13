import { useEffect, useId, useRef, useState, createContext } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../../contexts/AppContext'
import { IC } from '../../lib/helpers'
import { MODAL } from '../../lib/constants'
import { useDialogFocus } from '../../hooks/useDialogFocus'

/**
 * Modal of the Observatory, with the look of the site's other modals (overlay with blur, rounded
 * card, close button at the top right, Esc and click outside close it). It is drawn in a portal
 * so that no animated ancestor of the page can offset its fixed position.
 */
// Dialogs opened over an ObsModal (a species' modal): while one is up, Esc is theirs, not the form's
let openAbove = 0
export const isDialogAbove = () => openAbove > 0
export const dialogsAboveCount = () => openAbove
export function useDialogAboveObsModal() {
  useEffect(() => {
    openAbove += 1
    // Given back a moment later: when Esc closes the dialog above, the modal under it hears the same
    // key press, and must still see the dialog as open (React has already unmounted it by then)
    return () => { setTimeout(() => { openAbove -= 1 }, 0) }
  }, [])
}

/** True on a phone (under 640px) while `active`; follows the window. */
function usePhone(active) {
  const query = '(max-width: 639px)'
  const [phone, setPhone] = useState(() => active && typeof window !== 'undefined' && window.matchMedia?.(query).matches === true)
  useEffect(() => {
    if (!active || !window.matchMedia) return undefined
    const mq = window.matchMedia(query)
    const on = () => setPhone(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [active])
  return active && phone
}

/**
 * On a desktop modal, the element in the title's line (between the title and the ×) that content can
 * portal into, so a search can sit level with the title. null on a phone sheet and outside a modal:
 * the content then draws that part in its own place.
 */
export const ObsModalHeaderSlot = createContext(null)

/**
 * The place beside the ×, before the actions, that content can portal a control into (the form's
 * Private / Public switch). It exists on a desktop modal and on a phone sheet; null outside a modal.
 */
export const ObsModalActionsSlot = createContext(null)

/** The × and the actions of a window: plain beside the title, or as chips over a hero picture. */
function WindowButtons({ actions, onClose, closeLabel, overHero, slotRef = null }) {
  const base = overHero
    ? 'p-2 rounded-lg bg-black/40 text-white/80 hover:text-white transition-all outline-none focus-visible:ring-2 focus-visible:ring-white/70'
    : 'p-1 text-cream/40 hover:text-cream transition-colors outline-none focus-visible:ring-2 focus-visible:ring-cream/40 rounded-lg'
  return (
    <div className={`flex items-center ${overHero ? 'gap-2' : 'gap-1 -mr-1'}`}>
      <div ref={slotRef} className="contents" />
      {actions.map(a => (
        <button key={a.key} type="button" onClick={a.onClick} aria-label={a.label} title={a.label} data-focus={a.focus} className={`shrink-0 ${base}`}>
          <span aria-hidden="true" className="block [&>svg]:w-[18px] [&>svg]:h-[18px]">{a.icon}</span>
        </button>
      ))}
      <button type="button" onClick={onClose} aria-label={closeLabel} className={`shrink-0 ${base}`}>{IC.close}</button>
    </div>
  )
}

// ObsModals open at once (the photo viewer opens over the edit dialog): only the last one answers Esc
const openStack = []

/**
 * On a phone (under 640px) every ObsModal is a bottom sheet like the filters of the lists: it rises
 * from the bottom edge, takes the whole width, has a handle that can be dragged down to close it
 * and never gets taller than the screen less 50px (its content scrolls), so it takes only what it
 * needs. From 640px up it is the usual centred modal, of the size `size` says. `sheet={false}`
 * keeps the centred modal on a phone too. The focus moves in when it opens and goes back when it closes.
 * `contentKey`: the same window showing something else (a corner's view, its form): it starts at the top and
 * keeps the focus inside. `actions`: icon buttons ({ key, label, icon, onClick, focus }) that sit beside the ×.
 * `hero`: a picture that bleeds to the window's top and side edges, in place of the title's line; the × and the
 * actions float over it as chips (the title stays for screen readers), as in a species' sheet.
 */
export function ObsModal({ title, onClose, wide = false, size = 'md', sheet = true, sheetBackdrop = true, titleNowrap = false, contentKey = null, actions = [], hero = null, list = false, children }) {
  // A dialog that is a grid of cards needs a surface the cards stand out from (light theme)
  const surface = list ? { ...MODAL.surface, background: 'var(--modal-surface-list)' } : MODAL.surface
  const { t } = useApp()
  const titleId = useId()
  const token = useRef({})
  const [entered, setEntered] = useState(!sheet) // a sheet starts below the screen and rises on the next frames
  const [dragY, setDragY] = useState(0)
  const [dragging, setDragging] = useState(false)
  const startY = useRef(0)
  const sheetRef = useRef(null) // the dialog's element, as a sheet or centred
  useDialogFocus(sheetRef)
  const shownKey = useRef(contentKey)
  useEffect(() => {
    if (shownKey.current === contentKey) return
    shownKey.current = contentKey
    const dialog = sheetRef.current
    if (!dialog) return
    dialog.scrollTop = 0
    if (!dialog.contains(document.activeElement)) dialog.focus({ preventScroll: true })
  }, [contentKey])
  const phone = usePhone(sheet)
  const [headerSlot, setHeaderSlot] = useState(null)
  const [actionsSlot, setActionsSlot] = useState(null)

  useEffect(() => {
    if (!sheet || !phone) return undefined
    let inner = 0
    const outer = requestAnimationFrame(() => { inner = requestAnimationFrame(() => setEntered(true)) })
    return () => { cancelAnimationFrame(outer); cancelAnimationFrame(inner) }
  }, [sheet, phone])

  const onTouchStart = e => { startY.current = e.touches[0].clientY; setDragY(0); setDragging(true) }
  const onTouchMove = e => setDragY(Math.max(0, e.touches[0].clientY - startY.current))
  const onTouchEnd = () => {
    const h = sheetRef.current?.offsetHeight || 400
    setDragging(false)
    if (dragY > h * 0.4) onClose()
    setDragY(0)
  }

  useEffect(() => {
    const mine = token.current
    openStack.push(mine)
    return () => { openStack.splice(openStack.indexOf(mine), 1) }
  }, [])

  useEffect(() => {
    // stopPropagation: the page's own Esc (it closes the map's point panel) must not also fire and unmount what the dialog belongs to
    const onKey = e => {
      if (e.key === 'Escape' && openAbove === 0 && openStack[openStack.length - 1] === token.current) {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  if (sheet && phone) {
    return createPortal(
      <div
        className={`fixed inset-0 z-[200] flex items-end justify-center modal-outer ${sheetBackdrop ? '' : 'pointer-events-none'}`}
        style={sheetBackdrop ? { background: MODAL.overlay, backdropFilter: 'blur(8px)' } : undefined}
        onClick={e => { if (e.target === e.currentTarget) onClose() }}
      >
        <div
          ref={sheetRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          data-obs-dialog=""
          className="relative w-full rounded-t-2xl overflow-y-auto obs-modal-scroll pointer-events-auto outline-none"
          style={{
            ...surface,
            // black shadows stay literal across the Observatory: black at an alpha is the same in both themes
            boxShadow: sheetBackdrop ? undefined : '0 -8px 32px rgba(0,0,0,0.35)',
            maxHeight: 'calc(100dvh - 50px)',
            transform: dragging ? `translateY(${dragY}px)` : entered ? 'translateY(0)' : 'translateY(100%)',
            transition: dragging ? 'none' : 'transform 0.35s cubic-bezier(0.32,0.72,0,1)',
          }}
        >
          <div
            className={`flex flex-col items-center touch-none cursor-grab select-none ${hero ? 'absolute inset-x-0 top-0 z-20 pt-3 pb-4' : 'pt-4 pb-2'}`}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
          >
            <div className={`w-10 h-1 rounded-full ${hero ? 'bg-white/70' : 'bg-cream/20'}`} />
          </div>
          {hero && (
            <div className="relative">
              {/* Zero-height row that sticks to the top while the hero is on screen and scrolls away with it */}
              <div className="sticky top-0 z-10 h-0 flex justify-end items-start px-4">
                <div className="mt-4"><WindowButtons actions={actions} onClose={onClose} closeLabel={t.obsPointClose} overHero /></div>
              </div>
              {hero}
              <h2 id={titleId} className="sr-only">{title}</h2>
            </div>
          )}
          {/* `--modal-pb`: the bottom padding; `--modal-stick-b`: where what sticks to the bottom (the form's footer) sits, since here the scroll box has no padding. Both for it to reach the edge */}
          <div className={`px-6 pb-8 ${hero ? 'pt-5' : 'pt-2'}`} style={{ '--modal-pb': '2rem', '--modal-stick-b': '0px' }}>
            {!hero && (
              <div className="flex items-center justify-between gap-3 mb-5">
                <h2 id={titleId} className="font-display text-2xl font-semibold text-cream">{title}</h2>
                <WindowButtons actions={actions} onClose={onClose} closeLabel={t.obsPointClose} slotRef={setActionsSlot} />
              </div>
            )}
            <ObsModalActionsSlot.Provider value={actionsSlot}>
              {children}
            </ObsModalActionsSlot.Provider>
          </div>
        </div>
      </div>,
      document.body,
    )
  }

  // In browser fullscreen only the fullscreen element is drawn: the dialog goes inside it
  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 modal-outer"
      style={{ background: MODAL.overlay, backdropFilter: 'blur(8px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-obs-dialog=""
        className={`outline-none relative rounded-2xl w-full ${wide ? 'max-w-7xl' : size === 'xl' ? 'max-w-4xl' : size === 'lg' ? 'max-w-2xl' : 'max-w-md'} ${hero ? '' : 'p-6'} anim-scale max-h-[90vh] overflow-y-auto obs-modal-scroll`}
        style={surface}
      >
        {hero && (
          <div className="relative">
            {/* Zero-height row that sticks to the top while the hero is on screen and scrolls away with it */}
            <div className="sticky top-0 z-10 h-0 flex justify-end items-start px-4">
              <div className="mt-4"><WindowButtons actions={actions} onClose={onClose} closeLabel={t.obsPointClose} overHero /></div>
            </div>
            {hero}
            <h2 id={titleId} className="sr-only">{title}</h2>
          </div>
        )}
        <div className={hero ? 'p-6 pt-5' : undefined}>
        {/* Three columns so that whatever goes in the slot (a search) is centred on the dialog, not on the space left by the title */}
        {!hero && (
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] lg:grid-cols-[1fr_minmax(0,32rem)_1fr] items-center gap-4 mb-5">
            <h2 id={titleId} className={`font-display text-2xl font-semibold text-cream ${titleNowrap ? 'whitespace-nowrap' : ''}`}>{title}</h2>
            <div ref={setHeaderSlot} className="min-w-0" />
            <div className="justify-self-end">
              <WindowButtons actions={actions} onClose={onClose} closeLabel={t.obsPointClose} slotRef={setActionsSlot} />
            </div>
          </div>
        )}
        <ObsModalHeaderSlot.Provider value={headerSlot}>
          <ObsModalActionsSlot.Provider value={actionsSlot}>
            {children}
          </ObsModalActionsSlot.Provider>
        </ObsModalHeaderSlot.Provider>
        </div>
      </div>
    </div>,
    document.body,
  )
}
