import { useRef, useState } from 'react'
import { useApp } from '../../contexts/AppContext'
import { BackCloseScope, useBackClose } from '../../hooks/useBackClose'
import { BigCta } from './BigCta'
import { SAVE_SCENES } from './BigCtaScenes'
import { CornerModals } from './CornerModals'
import { CORNER_ACTION_SECONDARY, CornerDetails, CornerListLink } from './CornerView'
import { ObservatoryNotice } from './ObservatoryNotice'

const CARD = 'rounded-2xl p-4 space-y-3 min-w-0 overflow-hidden surface-featured [[data-theme=light]_&_.glass]:!bg-white/50 [[data-theme=light]_&_.glass]:hover:!bg-white/70 backdrop-blur-[16px]'

/**
 * The observed point's corner, a card of the zone: on top of everything in one column, on top of the right column
 * from lg up; it scrolls away with the page. A saved corner is read here (notes, species, photos), and «Ver mi
 * rincón» opens it in its dialog, where «Editar» turns the same window into the form. A point not saved gets the
 * invitation, whose button opens the form. While the saved points load the card only holds a place, so it never
 * invites to save what is saved; if they fail, it asks for them again.
 * In the dialog each step has its turn for the browser's Back: the window, the form over the view, the
 * confirmation over the form. Every way out (×, Esc, Back) goes one step.
 */
export function CornerCard({ point, saved, suggestedName, toponym = null, onOpenList }) {
  const { t } = useApp()
  const [mode, setMode] = useState('idle') // 'idle' | 'create' | 'view' | 'edit' | 'remove'
  const actionRef = useRef(null)
  const corner = saved.find(point)

  useBackClose(mode !== 'idle', () => setMode('idle'))
  useBackClose(mode === 'edit' || mode === 'remove', () => setMode('view'))
  useBackClose(mode === 'remove', () => setMode('edit'))

  const closeStep = () => setMode(m => (m === 'remove' ? 'edit' : m === 'edit' ? 'view' : 'idle'))
  // A form that saved: the edit goes back to the view, a new corner closes. By then Back may have moved on
  const onSaved = () => setMode(m => (m === 'edit' ? 'view' : m === 'create' ? 'idle' : m))
  // From the dialog the list takes its place; closed, the focus comes back to the card's button
  const openListFromDialog = onOpenList && (() => {
    actionRef.current?.focus({ preventScroll: true })
    setMode('idle')
    onOpenList()
  })

  const state = saved.status === 'error' ? 'error' : saved.status !== 'ready' ? 'loading' : corner ? 'saved' : 'new'

  return (
    // What opens over the card too (a photo, a species' card) closes with Back
    <BackCloseScope.Provider value>
      {/* One section and one button through «saved» and «new», so that the focus has somewhere to come back to */}
      <section
        aria-label={state === 'new' ? t.obsSaveCardTitle : t.obsCornerCardTitle}
        aria-busy={state === 'loading' || undefined}
        data-testid="corner-card"
        data-state={state}
        className={state === 'new' ? 'min-w-0' : CARD}
      >
        {/* A point not saved gets no card around it: the call to action is the card, on the ground (khaki) surface */}
        {state !== 'new' && (
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-[27px] leading-tight text-cream">{t.obsCornerCardTitle}</h2>
            {state === 'saved' && onOpenList && <CornerListLink onClick={onOpenList} />}
          </div>
        )}

        {state === 'loading' && (
          <div role="status" aria-label={t.obsSavedLoading} className="space-y-3 animate-pulse">
            <div className="h-[44px] rounded-xl bg-cream/[0.1]" />
            <div className="h-[44px] rounded-xl bg-cream/[0.1]" />
          </div>
        )}
        {state === 'error' && <ObservatoryNotice error={saved.error} onRetry={saved.reload} />}
        {state === 'new' && (
          <BigCta
            buttonRef={actionRef}
            testId="corner-action"
            haspopup="dialog"
            className="cta-big--card"
            title={t.obsSaveZoneButton}
            subtitle={t.obsCtaSaveSub}
            scenes={SAVE_SCENES}
            onClick={() => setMode('create')}
          />
        )}
        {state === 'saved' && <CornerDetails corner={corner} saved={saved} toponym={toponym} photos="card" />}

        {state === 'saved' && (
          <div className="flex justify-end pt-1">
            <button
              ref={actionRef}
              type="button"
              data-testid="corner-action"
              aria-haspopup="dialog"
              onClick={() => setMode(state === 'saved' ? 'view' : 'create')}
              className={CORNER_ACTION_SECONDARY}
            >
              {t.obsCornerOpen}
            </button>
          </div>
        )}
      </section>
      <CornerModals
        mode={mode}
        setMode={setMode}
        onClose={closeStep}
        onSaved={onSaved}
        onRemoved={() => setMode('idle')}
        point={point}
        saved={saved}
        suggestedName={suggestedName}
        view={{ toponym, onOpenList: openListFromDialog }}
      />
    </BackCloseScope.Provider>
  )
}
