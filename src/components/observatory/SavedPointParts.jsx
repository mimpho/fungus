import { useContext, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../../contexts/AppContext'
import { NAME_MAX, NOTES_MAX, conflictKind } from '../../lib/savedPoints'
import { PUBLIC_KIND, kindMeta, kindsFor, pinSvg, suggestKind } from '../../lib/cornerKinds'
import { MODAL } from '../../lib/constants'
import { useDialogFocus } from '../../hooks/useDialogFocus'
import { ObsModalActionsSlot, dialogsAboveCount, useDialogAboveObsModal } from './ObsModal'
import { SegmentedControl } from './SegmentedControl'
import { ObservatoryNotice } from './ObservatoryNotice'
import { CornerSpeciesPicker } from './CornerSpeciesPicker'
import { CornerLabelPicker } from './CornerLabelPicker'
import { MarkdownEditor } from './MarkdownEditor'
import { DRAFT_DELAY_MS, clearDraft, differs, recover, saveDraft } from '../../lib/cornerDraft'

export const BTN_PRIMARY = 'px-4 py-2 rounded-lg bg-bar hover:bg-bar-hover disabled:opacity-60 disabled:hover:bg-bar text-white text-sm font-medium transition-all'
export const BTN_SECONDARY = 'px-4 py-2 rounded-lg glass text-cream text-sm font-medium hover:[background-color:var(--ui-surface-hover)] disabled:opacity-60 transition-all'
const LABEL = 'block text-xs font-medium text-cream/70 mb-2'
const FIELD = 'w-full rounded-lg bg-cream/[0.08] px-3 py-2.5 text-base md:text-sm text-cream placeholder:text-cream/40 outline-none focus-visible:ring-2 focus-visible:ring-cream/30 transition-colors'

/** A heart split along a crack, the two pieces a little apart: no such icon in the shared set. */
export function BrokenHeart() {
  return (
    <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path transform="translate(-1.7 -0.6)" d="M12 7.636 10.682 6.318A4.5 4.5 0 0 0 4.318 6.318 4.5 4.5 0 0 0 4.318 12.682L12 20.364 11.2 16.6 12.9 13.4 10.9 11Z" />
      <path transform="translate(1.7 0.9)" d="M12 7.636 13.318 6.318A4.5 4.5 0 0 1 19.682 6.318 4.5 4.5 0 0 1 19.682 12.682L12 20.364 11.2 16.6 12.9 13.4 10.9 11Z" />
    </svg>
  )
}

/** Why a save, change or removal failed: 409 has two meanings, the rest is the common notice. */
export function SaveError({ error }) {
  const { t } = useApp()
  if (!error) return null
  if (error.kind === 'conflict') {
    return (
      <p role="alert" className="text-sm text-cream/90 rounded-xl glass-warm px-3 py-2">
        {conflictKind(error) === 'limit' ? t.obsSavedLimit : t.obsSavedDuplicate}
      </p>
    )
  }
  return <ObservatoryNotice error={error} />
}

/** The kinds as a select beside the name (the point of interest only for an administrator): the chosen one's pin sits inside it, and its meaning is the tooltip. */
function KindSelect({ value, onChange, uid, kinds, locked = false }) {
  const { t } = useApp()
  return (
    <div className="w-full sm:w-52 sm:shrink-0">
      <label htmlFor={`${uid}-kind`} className={LABEL}>{t.obsKindLabel}</label>
      <div className="relative" title={t[kindMeta(value).hintKey]}>
        {/* Static markup built from the kind's code: no user text in it */}
        <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 [&>svg]:w-[15px] [&>svg]:h-[19px] [&>svg]:!filter-none" dangerouslySetInnerHTML={{ __html: pinSvg(value) }} />
        <select
          id={`${uid}-kind`}
          value={value}
          onChange={e => onChange(e.target.value)}
          disabled={locked}
          className={`${FIELD} appearance-none pl-10 pr-8 ${locked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'} [&>option]:bg-modal [&>option]:text-cream`}
        >
          {kinds.map(k => <option key={k} value={k}>{t[kindMeta(k).labelKey]}</option>)}
        </select>
        <svg aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-cream/50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
      </div>
    </div>
  )
}

/** «¿Publicar?» / «¿Hacer privada?» over the form, a double check either way: Esc keeps things as they are (it does not close the dialog under it). */
function PublishConfirm({ publish, onKeep, onConfirm }) {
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
      <div ref={ref} role="alertdialog" aria-modal="true" aria-label={publish ? t.obsPublishTitle : t.obsUnpublishTitle} tabIndex={-1} data-obs-dialog="" className="outline-none w-full max-w-sm rounded-2xl p-6 space-y-5 text-cream" style={MODAL.surface}>
        <p className="text-base font-medium">{publish ? t.obsPublishTitle : t.obsUnpublishTitle}</p>
        <p className="text-sm text-cream/70">{publish ? t.obsPublishBody : t.obsUnpublishBody}</p>
        <div className="flex flex-wrap justify-end gap-3">
          {/* Publishing is not destructive: the olive button on the right is the one that goes ahead. Making private is the other way round (the safe answer is the olive one) */}
          {publish ? (
            <>
              <button type="button" onClick={onKeep} className={BTN_SECONDARY}>{t.obsPublishKeep}</button>
              <button type="button" onClick={onConfirm} className={BTN_PRIMARY}>{t.obsPublishYes}</button>
            </>
          ) : (
            <>
              <button type="button" onClick={onConfirm} className={BTN_SECONDARY}>{t.obsUnpublishYes}</button>
              <button type="button" onClick={onKeep} className={BTN_PRIMARY}>{t.obsUnpublishKeep}</button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

/**
 * Name, kind, tagged species and notes of a saved point («rincón»). A blank name is allowed: the
 * server then uses the place name (the placeholder says so). Used to create and to edit. `photos` is
 * the section between the species and the notes (the photos act at once, so they are not part of `form`).
 * `cornerSpecies` is the corner's species as the server has them: tagging a mushroom on a photo adds it there, and
 * the species that appear since the last time are added to the form too (what the user took off the form stays off). `onSubmit(form)` returns a promise; if it throws, the error is
 * shown here and the form stays as it was. With `onRemove` the footer has «Eliminar rincón» on the left; there is no
 * «Cancelar»: the dialog's own × closes it. `onDirtyChange(bool)` says whether there are unsaved changes.
 * `draftKey`: the form keeps a local draft under it (see lib/cornerDraft.js): it opens on the recovered one, with a line that
 * says so and a button to discard it; it is cleared when the form saves. Without a key (a new corner) there is no draft.
 */
export function SavePointForm({ initial, suggestedName, submitLabel, onSubmit, onRemove = null, photos = null, photoList = null, onDescribePhoto = null, cornerSpecies = null, startWith = null, nameRequired = false, onDirtyChange = null, draftKey = null, labelVocabulary = [] }) {
  const { t, lang, user } = useApp()
  const uid = useId()
  const isAdmin = user?.role === 'admin'
  const actionsSlot = useContext(ObsModalActionsSlot)
  const [confirming, setConfirming] = useState(null) // 'publish' | 'unpublish' while the double check is up
  // A draft written before a refresh or a closed tab: the form starts on it
  const [recovered, setRecovered] = useState(() => (draftKey ? recover(window.localStorage, draftKey, initial) : null))
  // A draft from before the labels existed has none
  const [form, setForm] = useState(recovered ? { labels: [], is_public: false, ...recovered.form } : initial)
  const [nameError, setNameError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const formRef = useRef(null)
  const suggested = suggestKind(form.kind, form.species_ids)
  const seenSpecies = useRef(cornerSpecies)

  useEffect(() => {
    if (!cornerSpecies) return
    const added = cornerSpecies.filter(id => !(seenSpecies.current ?? []).includes(id))
    seenSpecies.current = cornerSpecies
    if (added.length) {
      setForm(f => ({ ...f, species_ids: [...f.species_ids, ...added.filter(id => !f.species_ids.includes(id))] }))
    }
  }, [cornerSpecies])

  // Whether the form differs from what it started with, so the dialog can ask before closing over unsaved changes
  const dirty = form.name !== initial.name || form.kind !== initial.kind || form.notes !== initial.notes
    || form.species_ids.length !== initial.species_ids.length || form.species_ids.some(id => !initial.species_ids.includes(id))
    || form.labels.length !== initial.labels.length || form.labels.some((l, i) => l !== initial.labels[i])
    || Boolean(form.is_public) !== Boolean(initial.is_public)
  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange])

  // `initial` is a new object on every render of the dialog: the effect reads it from here
  const initialRef = useRef(initial)
  initialRef.current = initial

  // The draft follows the form a moment after each change (and at once if the page is going away); a form back at
  // what the corner holds has none. Closing and refreshing with changes asks the browser for the usual confirmation
  useEffect(() => {
    if (!draftKey) return undefined
    if (!dirty) {
      clearDraft(window.localStorage, draftKey)
      return undefined
    }
    const write = () => saveDraft(window.localStorage, draftKey, form, initialRef.current)
    const timer = setTimeout(write, DRAFT_DELAY_MS)
    const leaving = e => { write(); e.preventDefault(); e.returnValue = '' }
    window.addEventListener('pagehide', write)
    window.addEventListener('beforeunload', leaving)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pagehide', write)
      window.removeEventListener('beforeunload', leaving)
    }
  }, [draftKey, dirty, form])

  function discardDraft() {
    setForm(initial)
    setNameError(false)
    setRecovered(null)
    clearDraft(window.localStorage, draftKey)
  }

  // Opened by a button in a small scrolling panel: bring it into view. No field takes the focus (it would scroll the form), unless an empty spot asked for it
  // `startWith`: the empty spot of the corner's view that was pressed. 'notes' starts in the description's text area;
  // 'photo' opens the file chooser (the press is still the user's gesture, so the browser allows it)
  useEffect(() => {
    const form = formRef.current
    // In a dialog the form is taller than the box: bringing its end into view would scroll it down
    if (!form?.closest('[data-obs-dialog]')) form?.scrollIntoView?.({ block: 'nearest' })
    if (startWith === 'notes') {
      const area = form?.querySelector('textarea')
      area?.focus({ preventScroll: true })
      area?.scrollIntoView?.({ block: 'center' })
    } else if (startWith === 'photo') {
      const input = form?.querySelector('input[type=file]')
      input?.scrollIntoView?.({ block: 'center' })
      input?.click()
    }
  }, [])

  // A public zone that would stop being public (switched to Private, or its kind changed) asks first: it disappears for everyone
  const unpublishing = Boolean(initial.is_public) && !(form.is_public && form.kind === PUBLIC_KIND)
  // ... and a private one that would become public asks too: everyone will see it
  const publishing = !initial.is_public && form.is_public && form.kind === PUBLIC_KIND

  function submit(e) {
    e.preventDefault()
    if (busy) return
    // A corner that exists keeps a name: when creating, empty means «the place's name», when editing it is an error
    if (nameRequired && !form.name.trim()) {
      setNameError(true)
      formRef.current?.querySelector('input[type=text]')?.focus()
      return
    }
    if (unpublishing || publishing) {
      setConfirming(publishing ? 'publish' : 'unpublish')
      return
    }
    save()
  }

  async function save() {
    setConfirming(null)
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await onSubmit(form.kind === PUBLIC_KIND ? form : { ...form, is_public: false })
      if (draftKey) clearDraft(window.localStorage, draftKey)
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  // The Private / Public switch: for an administrator, once the kind is «point of interest» (a public row can have no other)
  const showSwitch = isAdmin && form.kind === PUBLIC_KIND
  // While it is public the kind cannot change (a public row can only be a point of interest): first make it private
  const kindLocked = showSwitch && Boolean(form.is_public)
  const publishSwitch = (
    <SegmentedControl
      label={t.obsVisLabel}
      value={Boolean(form.is_public)}
      onChange={is_public => setForm(f => ({ ...f, is_public }))}
      options={[{ value: false, label: t.obsVisPrivate }, { value: true, label: t.obsVisPublic }]}
    />
  )

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-5 mb-[calc(-1*var(--modal-pb,1.5rem))]" aria-label={t.obsSaveZoneTitle}>
      {/* What the choice means, right under the title and above the form */}
      {showSwitch && (
        <p role="status" className={`text-xs rounded-xl px-3 py-2 text-cream ${form.is_public ? 'glass-warm' : 'bg-cream/[0.06] text-cream/70'}`}>
          {form.is_public ? `${t.obsPublicNotice} ${t.obsKindLockedPublic}` : t.obsPrivateDraftNotice}
        </p>
      )}
      {initial.is_public && form.kind !== PUBLIC_KIND && (
        <p role="status" className="text-xs rounded-xl glass-warm px-3 py-2 text-cream">{t.obsKindUnpublishNotice}</p>
      )}
      {recovered && (
        <div role="status" data-testid="draft-notice" className="rounded-xl bg-blue-500/20 ring-1 ring-blue-400/30 px-3 py-2 text-xs text-cream space-y-1.5">
          <p>{t.obsDraftRecovered.replace('{date}', new Date(recovered.at).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' }))}</p>
          {recovered.serverChanged && <p>{t.obsDraftServerChanged}</p>}
          <button type="button" onClick={discardDraft} className="underline underline-offset-2 text-cream hover:text-white outline-none focus-visible:ring-2 focus-visible:ring-cream/40 rounded">{t.obsDraftDiscard}</button>
        </div>
      )}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-3">
        <div className="flex-1 min-w-0">
          <label htmlFor={`${uid}-name`} className={LABEL}>{t.obsSaveName}</label>
          <input
            id={`${uid}-name`}
            type="text"
            value={form.name}
            onChange={e => { setNameError(false); setForm(f => ({ ...f, name: e.target.value })) }}
            maxLength={NAME_MAX}
            placeholder={nameRequired ? undefined : suggestedName || t.obsSaveNameAuto}
            aria-invalid={nameError || undefined}
            aria-describedby={nameError ? `${uid}-name-error` : undefined}
            className={`${FIELD} ${nameError ? 'ring-2 ring-red-400/70' : ''}`}
          />
          {nameError && <p id={`${uid}-name-error`} role="alert" className="mt-2 text-xs text-red-300">{t.obsSaveNameRequired}</p>}
        </div>
        <KindSelect value={form.kind} onChange={kind => setForm(f => ({ ...f, kind, ...(kind === PUBLIC_KIND ? {} : { is_public: false }) }))} uid={uid} kinds={kindsFor(isAdmin)} locked={kindLocked} />
      </div>
      {/* Beside the dialog's ×: the choice that matters most sits where the eye leaves the title */}
      {showSwitch && (actionsSlot
        ? createPortal(<div className="mr-2">{publishSwitch}</div>, actionsSlot)
        : <div>{publishSwitch}</div>)}
      <div>
        <label htmlFor={`${uid}-notes`} className={LABEL}>{t.obsSaveNotes}</label>
        <MarkdownEditor
          id={`${uid}-notes`}
          rows={10}
          value={form.notes}
          onChange={notes => setForm(f => ({ ...f, notes }))}
          maxLength={NOTES_MAX}
          placeholder={t.obsSaveNotesPlaceholder}
          fieldClass={FIELD}
          photos={photoList}
          onDescribePhoto={onDescribePhoto}
        />
      </div>
      {photos}
      {/* Setas and labels are touched little: one block under the description and the photos */}
      <div className="space-y-5 rounded-2xl bg-cream/[0.04] p-4" data-testid="form-tags">
        <div>
          <span id={`${uid}-species`} className={LABEL}>{t.obsCornerSpecies}</span>
          <CornerSpeciesPicker value={form.species_ids} onChange={species_ids => setForm(f => ({ ...f, species_ids }))} withPhotos />
          {suggested && (
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-cream/80 rounded-xl glass-warm px-3 py-2">
              <span>{t.obsCornerSuggest}</span>
              <button type="button" onClick={() => setForm(f => ({ ...f, kind: suggested }))} className="underline underline-offset-2 text-cream hover:text-white">{t.obsCornerSuggestYes}</button>
            </p>
          )}
        </div>
        <div>
          <span className={LABEL}>{t.obsLabels}</span>
          <CornerLabelPicker value={form.labels} onChange={labels => setForm(f => ({ ...f, labels }))} vocabulary={labelVocabulary} />
        </div>
      </div>
      <SaveError error={error} />
      {/* Always in view: «Guardar» does not wait at the end of a long form */}
      <div className="sticky bottom-[var(--modal-stick-b,-1.5rem)] z-10 -mx-6 flex items-center gap-3 border-t border-cream/10 bg-[var(--modal-surface)] px-6 pb-[var(--modal-pb,1.5rem)] pt-4" data-testid="form-footer">
        {onRemove && (
          <button type="button" data-focus="remove" onClick={onRemove} disabled={busy} className="mr-auto px-3 py-2 rounded-lg text-sm font-medium text-cream/70 hover:text-cream hover:bg-white/10 disabled:opacity-60 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-cream/40">
            {form.is_public && form.kind === PUBLIC_KIND ? t.obsSavedRemovePoi : t.obsSavedRemove}
          </button>
        )}
        <div className="flex gap-3 ml-auto">
          <button type="submit" disabled={busy} className={BTN_PRIMARY}>{busy ? t.obsSaving : publishing ? t.obsSaveZoneSubmit : unpublishing ? t.obsUnpublishSubmit : submitLabel}</button>
        </div>
      </div>
      {confirming && <PublishConfirm publish={confirming === 'publish'} onKeep={() => setConfirming(null)} onConfirm={save} />}
    </form>
  )
}

/** «¿Eliminar “X” de Zonas guardadas?» with its two answers, centred. */
export function RemoveConfirm({ name, onConfirm, onCancel, poi = false, isPublic = false }) {
  const { t } = useApp()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function confirm() {
    setBusy(true)
    setError(null)
    try {
      await onConfirm()
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <div role="alertdialog" aria-label={poi ? t.obsSavedRemovePoi : t.obsSavedRemove} className="space-y-6">
      <p className="text-base text-cream/90">{(poi ? t.obsSavedRemovePoiConfirm : t.obsSavedRemoveConfirm).replace('{name}', name)}</p>
      {isPublic && <p className="text-sm text-cream/70">{t.obsSavedRemovePublicWarning}</p>}
      <SaveError error={error} />
      <div className="flex flex-wrap justify-center gap-4 pt-2">
        <button type="button" onClick={confirm} disabled={busy} className={`${BTN_PRIMARY} !px-7 !py-3 !text-base`}>{busy ? t.obsSaving : t.obsSavedRemoveYes}</button>
        <button type="button" onClick={onCancel} disabled={busy} className={`${BTN_SECONDARY} !px-7 !py-3 !text-base`}>{t.obsSavedKeep}</button>
      </div>
    </div>
  )
}
