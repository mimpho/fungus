import { RefreshCw } from 'lucide-react'
import { useRef, useState } from 'react'
import { useApp } from '../../contexts/AppContext'
import { BackCloseScope, useBackClose } from '../../hooks/useBackClose'
import { pinSvg } from '../../lib/cornerKinds'
import { IC } from '../../lib/helpers'
import { CornerModals } from './CornerModals'

// One size for every state: under 640px a line of its own, from 640px beside the ×
const BASE = 'w-[188px] h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-cream/60'
// Not saved, it invites: the look of the map's «Observar». Saved or to retry, quiet
const INVITE = 'border-transparent bg-white text-[var(--nav-active)] [[data-theme=light]_&]:bg-[var(--nav-active)] [[data-theme=light]_&]:text-white hover:brightness-95'
const QUIET = 'border-cream/10 bg-cream/[0.07] text-cream hover:bg-cream/[0.12]'
const LOADING = 'border-transparent bg-cream/[0.1] animate-pulse cursor-default'

/**
 * The observed zone's corner, in its header: «Guardar rincón» opens the form, «Ver mi rincón» opens the corner
 * to be read (with «Editar» inside, which turns the same window into the form). While the saved points load it
 * only holds its place, so it never invites to save what is saved; if they fail, it asks for them again.
 * Each step has its turn for the browser's Back: the window, the form over the view, the confirmation over the
 * form. Every way out (×, Esc, Back) goes one step.
 */
export function CornerButton({ point, saved, suggestedName, toponym = null, onOpenList }) {
  const { t } = useApp()
  const [mode, setMode] = useState('idle') // 'idle' | 'create' | 'view' | 'edit' | 'remove'
  const buttonRef = useRef(null)
  const corner = saved.find(point)

  useBackClose(mode !== 'idle', () => setMode('idle'))
  useBackClose(mode === 'edit' || mode === 'remove', () => setMode('view'))
  useBackClose(mode === 'remove', () => setMode('edit'))

  const closeStep = () => setMode(m => (m === 'remove' ? 'edit' : m === 'edit' ? 'view' : 'idle'))
  // A form that saved: the edit goes back to the view, a new corner closes. By then Back may have moved on
  const onSaved = () => setMode(m => (m === 'edit' ? 'view' : m === 'create' ? 'idle' : m))
  // The list takes the corner's place; closed, the focus comes back to this button
  const openList = onOpenList && (() => {
    buttonRef.current?.focus({ preventScroll: true })
    setMode('idle')
    onOpenList()
  })

  const state = saved.status === 'error' ? 'error' : saved.status !== 'ready' ? 'loading' : corner ? 'saved' : 'new'
  const label = state === 'error' ? t.obsRetry : state === 'saved' ? t.obsCornerOpen : t.obsSaveZoneButton
  const act = () => {
    if (state === 'error') saved.reload()
    else if (state !== 'loading') setMode(state === 'saved' ? 'view' : 'create')
  }

  return (
    <>
      {/* One element through every state, so that the focus has somewhere to come back to */}
      <button
        ref={buttonRef}
        type="button"
        data-testid="corner-button"
        data-state={state}
        onClick={act}
        aria-disabled={state === 'loading' || undefined}
        aria-busy={state === 'loading' || undefined}
        aria-label={state === 'loading' ? t.obsSavedLoading : undefined}
        aria-haspopup={state === 'new' || state === 'saved' ? 'dialog' : undefined}
        className={`${BASE} ${state === 'loading' ? LOADING : state === 'new' ? INVITE : QUIET}`}
      >
        {state === 'new' && <span aria-hidden="true" className="[&>svg]:w-[18px] [&>svg]:h-[18px]">{IC.heart(false)}</span>}
        {state === 'saved' && <span aria-hidden="true" className="shrink-0 [&>svg]:w-[18px] [&>svg]:h-[23px]" dangerouslySetInnerHTML={{ __html: pinSvg(corner.kind) }} />}
        {state === 'error' && <RefreshCw size={18} aria-hidden="true" />}
        {state !== 'loading' && <span>{label}</span>}
      </button>
      <BackCloseScope.Provider value>
        <CornerModals
          mode={mode}
          setMode={setMode}
          onClose={closeStep}
          onSaved={onSaved}
          onRemoved={() => setMode('idle')}
          point={point}
          saved={saved}
          suggestedName={suggestedName}
          intro={t.obsSaveCardBody}
          view={{ toponym, onOpenList: openList }}
        />
      </BackCloseScope.Provider>
    </>
  )
}
