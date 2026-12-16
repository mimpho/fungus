import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../../contexts/AppContext'
import { buildChanges, buildCreate, formFromSaved } from '../../lib/savedPoints'
import { DEFAULT_KIND, PUBLIC_KIND } from '../../lib/cornerKinds'
import { vocabularyOf } from '../../lib/cornerLabels'
import { useDialogFocus } from '../../hooks/useDialogFocus'
import { MODAL } from '../../lib/constants'
import { BTN_PRIMARY, BTN_SECONDARY, RemoveConfirm, SavePointForm } from './SavedPointParts'
import { ObsModal, dialogsAboveCount, useDialogAboveObsModal } from './ObsModal'
import { CornerPhotos, useSharedPhotos } from './CornerPhotos'
import { CornerHeader, headerState, placeName } from './CornerHeader'
import { forestPicture } from '../../lib/habitat'
import { CornerView } from './CornerView'
import { IC } from '../../lib/helpers'
import { clearDraft, draftKey } from '../../lib/cornerDraft'

/** «¿Descartar los cambios?» over the form: Esc is for it (it keeps editing), not for the dialog under it. */
function DiscardConfirm({ onKeep, onDiscard }) {
  const { t } = useApp()
  const ref = useRef(null)
  useDialogAboveObsModal()
  useDialogFocus(ref)
  useEffect(() => {
    const onKey = e => {
      if (e.key !== 'Escape' || dialogsAboveCount() > 1) return
      e.stopPropagation()
      onKeep()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onKeep])
  return createPortal(
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-4" style={{ background: MODAL.overlay }}>
      <div ref={ref} role="alertdialog" aria-modal="true" aria-label={t.obsDiscardTitle} tabIndex={-1} data-obs-dialog="" className="outline-none w-full max-w-sm rounded-2xl p-6 space-y-5 text-cream" style={MODAL.surface}>
        <p className="text-base font-medium">{t.obsDiscardTitle}</p>
        <p className="text-sm text-cream/70">{t.obsDiscardBody}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onDiscard} className={BTN_SECONDARY}>{t.obsDiscardYes}</button>
          <button type="button" onClick={onKeep} className={BTN_PRIMARY}>{t.obsDiscardKeep}</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

const EMPTY = { name: '', notes: '', kind: DEFAULT_KIND, species_ids: [], labels: [], is_public: false }

/**
 * The edit form of a saved corner. Photos act at once (upload, tag, delete), not with «Guardar cambios»: a section of the
 * form between the species and the notes. Their list (`shared`, owned by the dialog) is also the description's editor's (to
 * insert a photo and to draw it in the preview) and the viewer is the same one.
 */
function EditForm({ corner, saved, shared, ...formProps }) {
  return (
    <SavePointForm
      {...formProps}
      nameRequired
      photos={<CornerPhotos variant="form" key={`photos-${corner.id}`} corner={corner} shared={shared} onChanged={() => saved.refresh(corner.id)} />}
      photoList={shared.api.photos}
      onDescribePhoto={shared.api.describe}
    />
  )
}

/**
 * The dialogs of a corner: `mode` is 'create' (the point is not saved), 'view', 'edit' or 'remove'
 * (it is), anything else shows nothing. The last three are one window whose content changes. The
 * caller owns `mode` so that any button can open them (the zone's header, the map's point panel)
 * and says where each way out goes: `onClose` (×, Esc, outside, «keep it»), `onSaved` (a form that
 * saved) and `onRemoved`; the last two are `onClose` when not given. With `setMode` the edit dialog
 * offers «Eliminar rincón» (it switches to 'remove') and the view «Editar».
 * `view`: what 'view' needs ({ toponym, onOpenList, onObserve, cta }): `onObserve` is the map's «Observar zona», the block at the foot of the view; `cta`
 * ({ title, subtitle, onClick, ground }) is one more button there (see CornerView).
 * `zone`: the dialogs are of this public point of interest, not of the user's corner at `point` (with no `setMode` it is read only). `sourceId`: the
 * zone a new corner is copied from.
 */
export function CornerModals({ mode, setMode, onClose, onSaved = onClose, onRemoved = onClose, point, saved, suggestedName, view = null, zone = null, sourceId = null }) {
  const { t, user, lang } = useApp()
  const existing = zone ?? saved.find(point)
  // The edit form's local draft (see lib/cornerDraft.js) is per user and corner
  const editDraftKey = user && existing ? draftKey(user.id ?? user.email, existing.id) : null
  const bodyRef = useRef(null)
  const cameFrom = useRef(mode)
  const dirty = useRef(false)
  const [asking, setAsking] = useState(false)
  const [startWith, setStartWith] = useState(null) // the empty spot of the view that opened the form: 'notes' | 'photo'
  // The corner's photos and viewer, once for the view (its header over the window's top, the photos in the text) and the form
  // The labels the form suggests: the ones the user's other corners already hold
  const labelVocabulary = useMemo(() => vocabularyOf(saved.points, { except: existing?.id ?? null, lang }), [saved.points, existing?.id, lang])
  const shared = useSharedPhotos(existing ?? null, () => saved.refresh(existing.id))
  const setDirty = useCallback(value => { dirty.current = value }, [])
  // ×, Esc, outside and the phone's handle go through here: with unsaved changes in the form they ask first
  const closeAsking = useCallback(() => {
    if (dirty.current) setAsking(true)
    else onClose()
  }, [onClose])
  const keepEditing = useCallback(() => setAsking(false), [])
  const discard = () => {
    setAsking(false)
    dirty.current = false
    if (editDraftKey) clearDraft(window.localStorage, editDraftKey) // “Descartar” also throws the draft away
    onClose()
  }

  useEffect(() => { if (mode !== 'edit') setStartWith(null) }, [mode])

  // Back from the form or from the confirmation, the focus returns to the button that led there
  useEffect(() => {
    const from = cameFrom.current
    cameFrom.current = mode
    const id = from === 'edit' && mode === 'view' ? 'edit' : from === 'remove' && mode === 'edit' ? 'remove' : null
    if (id) (bodyRef.current?.closest('[data-obs-dialog]') ?? bodyRef.current)?.querySelector(`[data-focus="${id}"]`)?.focus()
  }, [mode])

  async function create(form) {
    const created = await saved.add({ ...buildCreate(point, form), ...(sourceId ? { source_point_id: sourceId } : {}) })
    onSaved(created)
  }

  async function edit(form) {
    const changes = buildChanges(existing, form)
    const updated = Object.keys(changes).length ? await saved.update(existing.id, changes) : existing
    onSaved(updated) // the row as it is now: a publish or an unpublish moves it, and the card decides where to go
  }

  async function remove() {
    await saved.remove(existing.id)
    onRemoved()
  }

  if (mode === 'create' && !existing) {
    return (
      <ObsModal title={t.obsSaveZoneTitle} onClose={closeAsking} size="xl" titleNowrap>
        <SavePointForm
          key="new"
          photos={(
            <div>
              <span className="block text-xs font-medium text-cream/70 mb-2">{t.obsPhotos}</span>
              <p className="text-xs text-cream/60">{t.obsPhotoAfterSave}</p>
            </div>
          )}
          initial={EMPTY}
          labelVocabulary={labelVocabulary}
          suggestedName={suggestedName}
          submitLabel={t.obsSaveSubmit}
          onSubmit={create}
          onDirtyChange={setDirty}
        />
        {asking && <DiscardConfirm onKeep={keepEditing} onDiscard={discard} />}
      </ObsModal>
    )
  }
  if (!existing || !['view', 'edit', 'remove'].includes(mode)) return null
  // Only a public one is a «punto de interés» to delete: a draft of that kind is one of the administrator's corners
  const isPoi = existing.is_public === true
  const title = mode === 'view' ? (isPoi ? t.obsZoneHere : t.obsCornerCardTitle) : mode === 'edit' ? (existing.kind === PUBLIC_KIND ? t.obsEditPoiTitle : t.obsSavedEditTitle) : isPoi ? t.obsSavedRemovePoi : t.obsSavedRemove
  // The view: the header photo bleeds to the window's top, and «Editar» is the pencil beside the ×
  const header = headerState(existing, shared.api)
  // The administrator's own points of interest say whether they are published (a tag at the top left of the view)
  const statusTag = mode === 'view' && user?.role === 'admin' && existing.kind === PUBLIC_KIND
    ? (
      <span data-testid="zone-status" className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${existing.is_public ? 'bg-bar text-white' : 'bg-black/65 text-cream'}`}>
        {existing.is_public ? t.obsStatusPublished : t.obsZoneDraftTag}
      </span>
    )
    : null
  // No header photo: the old static zones' header of the forest around the point stands in (held, pulsing, while the forest loads)
  const fallback = header.band ? null : forestPicture(view?.forest)
  const waitingForest = !header.band && !fallback && Boolean(view?.forestLoading)
  const hero = mode === 'view' && (header.band || fallback || waitingForest)
    ? <CornerHeader bleed badge={statusTag} corner={existing} photos={shared.api.photos} place={placeName(existing, view?.toponym)} pending={header.pending || waitingForest} fallback={fallback} onOpen={shared.setViewing} onImageError={shared.api.refreshUrls} />
    : null
  const actions = mode === 'view' && setMode
    ? [{ key: 'edit', label: t.obsSavedEdit, icon: IC.pencil, onClick: () => setMode('edit'), focus: 'edit' }]
    : []
  // With a view behind it the confirmation keeps the window's width, so it does not jump
  return (
    <ObsModal key="corner" title={title} onClose={closeAsking} size={mode === 'remove' && !view ? 'md' : 'xl'} titleNowrap contentKey={mode} actions={actions} hero={hero}>
      <div ref={bodyRef}>
        {mode === 'view' && (
          <CornerView corner={existing} saved={saved} heroShown={Boolean(hero)} toponym={view?.toponym} onOpenList={view?.onOpenList} shared={shared} onObserve={view?.onObserve} cta={view?.cta} badge={statusTag} onAdd={setMode ? what => { setStartWith(what); setMode('edit') } : null} />
        )}
        {mode === 'edit' && (
          <EditForm
            key={`edit-${existing.id}`}
            corner={existing}
            saved={saved}
            shared={shared}
            startWith={startWith}
            draftKey={editDraftKey}
            initial={formFromSaved(existing)}
            labelVocabulary={labelVocabulary}
            cornerSpecies={existing.species_ids}
            suggestedName={suggestedName}
            // Back from the confirmation the focus is for «Eliminar rincón», not for the name
            submitLabel={t.obsSavedUpdate}
            onRemove={setMode ? () => setMode('remove') : null}
            onSubmit={edit}
            onDirtyChange={setDirty}
          />
        )}
        {mode === 'remove' && <RemoveConfirm name={existing.name} onConfirm={remove} onCancel={onClose} poi={isPoi} isPublic={isPoi} />}
      </div>
      {asking && <DiscardConfirm onKeep={keepEditing} onDiscard={discard} />}
    </ObsModal>
  )
}
