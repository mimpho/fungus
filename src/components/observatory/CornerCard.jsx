import { useRef, useState } from 'react'
import { useApp } from '../../contexts/AppContext'
import { BackCloseScope, useBackClose } from '../../hooks/useBackClose'
import { BigCta } from './BigCta'
import { SAVE_SCENES } from './BigCtaScenes'
import { CornerModals } from './CornerModals'
import { CornerBrief } from './CornerBrief'
import { ObservatoryNotice } from './ObservatoryNotice'
import { useCornerUrl } from './cornerUrl'

const CARD = 'rounded-2xl min-w-0 overflow-hidden surface-featured [[data-theme=light]_&_.glass]:!bg-white/50 [[data-theme=light]_&_.glass]:hover:!bg-white/70 backdrop-blur-[16px]'

/**
 * The observed point's corner, a card of the zone: on top of everything in one column, on top of the right column
 * from lg up; it scrolls away with the page. A saved corner is shown here in brief (title, two lines, three photos), all of it a button that opens it in its dialog, where «Editar» turns the same window into the form. A point not saved gets the
 * invitation, whose button opens the form. While the saved points load the card only holds a place, so it never
 * invites to save what is saved; if they fail, it asks for them again.
 * In the dialog each step has its turn for the browser's Back: the window, the form over the view, the
 * confirmation over the form. Every way out (×, Esc, Back) goes one step.
 */
export function CornerCard({ point, saved, suggestedName, toponym = null, onOpenList }) {
  const { t, user } = useApp()
  const [mode, setMode] = useState('idle') // 'idle' | 'create' | 'view' | 'edit' | 'remove'
  const actionRef = useRef(null)
  const corner = saved.find(point)
  // A point of interest here: the corner saved from it keeps the link, with its name. The administrator's own zone is not copied (one owner, one row per place)
  const zone = saved.findZone?.(point) ?? null
  const ownZone = zone && user?.role === 'admin'
  // The address says which corner's dialog is open (and in which step); a page opened on it reopens it here
  useCornerUrl(corner, mode, setMode, { restore: true })

  useBackClose(mode !== 'idle', () => setMode('idle'))
  useBackClose(mode === 'edit' || mode === 'remove', () => setMode('view'))
  useBackClose(mode === 'remove', () => setMode('edit'))

  const closeStep = () => setMode(m => (m === 'remove' ? 'edit' : m === 'edit' ? 'view' : 'idle'))
  // A form that saved: the edit goes back to the view, a new corner closes. By then Back may have moved on
  const onSaved = () => setMode(m => (m === 'edit' ? 'view' : m === 'create' ? 'idle' : m))
  // From the dialog the list takes its place; closed, the focus comes back to the card's button
  // `label`: a label of the corner that was clicked, the list opens filtered by it
  const openListFromDialog = onOpenList && ((label = null) => {
    actionRef.current?.focus({ preventScroll: true })
    setMode('idle')
    onOpenList(label)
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
        {state === 'loading' && (
          <div role="status" aria-label={t.obsSavedLoading} className="space-y-3 p-4 animate-pulse">
            <div className="h-[44px] rounded-xl bg-cream/[0.1]" />
            <div className="h-[44px] rounded-xl bg-cream/[0.1]" />
          </div>
        )}
        {state === 'error' && <div className="p-4"><ObservatoryNotice error={saved.error} onRetry={saved.reload} /></div>}
        {state === 'new' && !ownZone && (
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
        {/* The corner in brief is one call to action: it opens the corner's dialog, where it is read in full and edited */}
        {state === 'saved' && <CornerBrief corner={corner} toponym={toponym} onOpen={() => setMode('view')} buttonRef={actionRef} />}
      </section>
      <CornerModals
        mode={mode}
        setMode={setMode}
        onClose={closeStep}
        onSaved={onSaved}
        onRemoved={() => setMode('idle')}
        point={point}
        saved={saved}
        suggestedName={zone?.name ?? suggestedName}
        sourceId={zone?.id ?? null}
        view={{ toponym, onOpenList: openListFromDialog }}
      />
    </BackCloseScope.Provider>
  )
}
