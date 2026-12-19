import { ChevronLeft, ChevronRight, LayoutPanelTop, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../../contexts/AppContext'
import { useSpeciesRows } from '../../hooks/useSpeciesRows'
import { IC } from '../../lib/helpers'
import { dialogsAboveCount, useDialogAboveObsModal } from './ObsModal'
import { CornerSpeciesPicker } from './CornerSpeciesPicker'
import { photoErrorText } from './photoErrors'
import { useDialogFocus } from '../../hooks/useDialogFocus'
import { useScopedBackClose } from '../../hooks/useBackClose'
import { PHOTO_DESCRIPTION_MAX } from '../../lib/cornerKinds'
import { lockFullScreen } from '../../lib/scrollLock'

const ICON_BTN = 'p-2 rounded-xl hover:bg-white/10 text-cream/70 hover:text-cream disabled:opacity-60 transition-colors'
const OVERLAY_BTN = 'px-4 py-2 rounded-xl bg-transparent border border-white/70 hover:bg-white/10 hover:border-white disabled:opacity-60 disabled:hover:bg-transparent text-white text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-white/50'
/** A line of the caption that is edited by pressing it: the text and a pencil beside it, one button */
const EDITABLE = 'inline-flex max-w-full items-center justify-center gap-2 rounded-lg px-3 py-1.5 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/50'
const ARROW = 'hidden sm:flex absolute top-1/2 -translate-y-1/2 z-10 w-12 h-12 rounded-full glass items-center justify-center text-cream/70 hover:text-cream hover:bg-white/10 transition-all'

/**
 * One photo of a corner in full screen, like the photo viewer of a species' sheet (black
 * backdrop, the picture as large as it fits, arrows, swipe, Esc), with the header mark and delete as icons at the top right, and under the picture the description and the tagged
 * mushrooms (tagging uses the same search as the corner's own). Tagging and the confirmation of the delete are dialogs over
 * the whole viewer, so the photo is not left half done by closing it. Left and right arrows
 * (and the buttons) move between the corner's photos. Under the picture: the photo's description in plain text (or, with
 * `onDescribe`, an «Añadir descripción» prompt; pressing either writes it in place) and below it, in italics, the
 * common names of the mushrooms tagged on it. `onTag(id, ids)` and `onDelete(id)` return
 * promises; if one throws, the error is shown here and nothing changes. Without them the viewer only
 * shows the photos (the card and the map's panel both pass them).
 * It is drawn above the dialogs of the Observatory (z 200) and below the species' sheet (z 300),
 * so a tagged mushroom's sheet can open over it. Esc goes back from tagging or deleting to the
 * photo, and from the photo closes the viewer; the dialog under it does not hear it.
 */
export function PhotoViewer({ photos, index, onIndex, onClose, onTag, onDelete, onHeader = null, onDescribe = null }) {
  const { t } = useApp()
  useDialogAboveObsModal()
  useEffect(() => lockFullScreen(), [])
  const rows = useSpeciesRows()
  const [mode, setMode] = useState('view') // 'view' | 'tag' | 'delete' | 'describe' (the description is written under the photo)
  const [draft, setDraft] = useState([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const touch = useRef(null)
  const dialogRef = useRef(null)
  useDialogFocus(dialogRef)
  // Back, where it counts, does what Esc does: from tagging or deleting to the photo, from the photo out
  useScopedBackClose(true, () => { if (!busy) onClose() })
  useScopedBackClose(mode !== 'view', () => { if (!busy) setMode('view') })
  const photo = photos[index]
  const byId = new Map(rows.map(r => [r.id, r]))
  const tagged = photo.species_ids.map(id => byId.get(id) ?? { id, name: id, scientific: '', photo: null })

  // A step takes its buttons away with it: the focus stays in the viewer
  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.contains(document.activeElement)) dialog.focus({ preventScroll: true })
  }, [mode])

  // Moving to another photo leaves any edit behind
  useEffect(() => {
    setMode('view')
    setError(null)
  }, [photo?.id])

  useEffect(() => {
    const onKey = e => {
      if (dialogsAboveCount() > 1) return // a species' sheet is open over the viewer: the keys are its own
      if (e.key === 'Escape') {
        e.stopPropagation()
        if (busy) return
        if (mode === 'view') onClose()
        else setMode('view')
      }
      if (mode !== 'view') return
      if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1)
      if (e.key === 'ArrowRight' && index < photos.length - 1) onIndex(index + 1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [mode, busy, index, photos.length, onIndex, onClose])

  async function run(action) {
    setBusy(true)
    setError(null)
    try {
      await action()
      return true
    } catch (err) {
      setError(err)
      return false
    } finally {
      setBusy(false)
    }
  }

  function openTagging() {
    setDraft(photo.species_ids)
    setMode('tag')
  }

  async function saveDescription() {
    if (await run(() => onDescribe(photo.id, text))) setMode('view')
  }

  async function saveTags() {
    if (await run(() => onTag(photo.id, draft))) setMode('view')
  }

  function onTouchEnd(e) {
    const start = touch.current
    touch.current = null
    if (!start || mode !== 'view') return
    const dx = e.changedTouches[0].clientX - start.x
    const dy = e.changedTouches[0].clientY - start.y
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 40) {
      if (dx < 0 && index < photos.length - 1) onIndex(index + 1)
      if (dx > 0 && index > 0) onIndex(index - 1)
    }
  }

  const title = t.obsPhotoViewTitle.replace('{n}', index + 1).replace('{total}', photos.length)

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      data-obs-dialog=""
      className="on-black fixed inset-0 z-[250] flex flex-col outline-none"
      style={{ background: 'rgba(0,0,0,0.96)' /* literal: a black backdrop, the same in both themes */, paddingTop: 'var(--safe-top)', paddingBottom: 'var(--safe-bottom)' /* the camera cut-out and the gesture bar of the installed app */ }}
      onClick={() => { if (mode === 'view') onClose() }}
    >
      <div className="flex items-center justify-between px-6 py-4 shrink-0" onClick={e => e.stopPropagation()}>
        <span className="text-cream/60 text-sm font-medium">
          {index + 1} / {photos.length}
          {photo.is_header && <span className="ml-3 text-cream/90">{t.obsPhotoIsHeader}</span>}
        </span>
        <div className="flex items-center gap-1">
          {mode === 'view' && onTag && onDelete && (
            <>
              {onHeader && (
                <button
                  type="button"
                  onClick={() => run(() => onHeader(photo.id, !photo.is_header))}
                  disabled={busy}
                  aria-pressed={!!photo.is_header}
                  aria-label={photo.is_header ? t.obsPhotoClearHeader : t.obsPhotoSetHeader}
                  title={photo.is_header ? t.obsPhotoClearHeader : t.obsPhotoSetHeader}
                  className={`${ICON_BTN} ${photo.is_header ? 'text-cream bg-white/10' : ''}`}
                >
                  <LayoutPanelTop size={20} aria-hidden="true" />
                </button>
              )}
              <button type="button" onClick={() => setMode('delete')} aria-label={t.obsPhotoDelete} title={t.obsPhotoDelete} className={ICON_BTN}>
                <Trash2 size={20} aria-hidden="true" />
              </button>
            </>
          )}
          <button type="button" onClick={onClose} disabled={busy} aria-label={t.obsPointClose} className={ICON_BTN}>
            {IC.close}
          </button>
        </div>
      </div>

      <div
        className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden"
        onClick={e => e.stopPropagation()}
        onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }}
        onTouchEnd={onTouchEnd}
      >
        {index > 0 && mode === 'view' && (
          <button type="button" onClick={() => onIndex(index - 1)} aria-label={t.obsPhotoPrev} className={`${ARROW} left-4`}>
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
        )}
        {photo.large_url && <img key={photo.id} src={photo.large_url} alt="" className="w-full h-full object-contain" />}
        {index < photos.length - 1 && mode === 'view' && (
          <button type="button" onClick={() => onIndex(index + 1)} aria-label={t.obsPhotoNext} className={`${ARROW} right-4`}>
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="shrink-0 mx-auto w-full max-w-3xl px-4 pt-3 pb-5 min-h-[4.5rem] flex flex-col items-center justify-center gap-2 text-center" onClick={e => e.stopPropagation()}>
        {mode === 'describe' ? (
          <div className="w-full max-w-xl space-y-2">
            <input
              type="text"
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); saveDescription() } }}
              maxLength={PHOTO_DESCRIPTION_MAX}
              autoFocus
              disabled={busy}
              aria-label={t.obsPhotoDescription}
              placeholder={t.obsPhotoDescriptionPlaceholder}
              className="w-full rounded-lg bg-white/10 px-3 py-2 text-center text-base text-cream placeholder:text-cream/40 outline-none"
            />
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={saveDescription} disabled={busy} className={OVERLAY_BTN}>{t.obsPhotoDescriptionSave}</button>
              <button type="button" onClick={() => setMode('view')} disabled={busy} className={OVERLAY_BTN}>{t.obsPhotoDescriptionCancel}</button>
            </div>
            {error && <p role="alert" className="text-sm text-cream/90 rounded-xl glass-warm px-3 py-2">{photoErrorText(t, error)}</p>}
          </div>
        ) : photo.description ? (
          onDescribe ? (
            <button type="button" onClick={() => { setText(photo.description); setMode('describe') }} aria-label={`${t.obsPhotoDescriptionEdit}: ${photo.description}`} title={t.obsPhotoDescriptionEdit} className={EDITABLE}>
              <span className="break-words text-base text-cream">{photo.description}</span>
              <Pencil size={14} aria-hidden="true" className="shrink-0 text-cream/60" />
            </button>
          ) : <p className="break-words text-base text-cream">{photo.description}</p>
        ) : onDescribe ? (
          <button type="button" onClick={() => { setText(''); setMode('describe') }} className={`${EDITABLE} text-sm text-cream/60 hover:text-cream`}>
            <Plus size={16} aria-hidden="true" />
            {t.obsPhotoDescriptionAdd}
          </button>
        ) : null}
        {mode === 'tag' && (
          <div className="w-full max-w-xl space-y-2 text-left">
            <CornerSpeciesPicker value={draft} onChange={setDraft} withPhotos pillsFirst dropUp />
            <div className="flex justify-center">
              <button type="button" onClick={saveTags} disabled={busy} className={OVERLAY_BTN}>{t.obsPhotoTagDone}</button>
            </div>
            {error && <p role="alert" className="text-sm text-cream/90 rounded-xl glass-warm px-3 py-2 text-center">{photoErrorText(t, error)}</p>}
          </div>
        )}
        {mode !== 'describe' && mode !== 'tag' && (tagged.length > 0 ? (
          onTag && onDelete ? (
            <button type="button" onClick={openTagging} aria-label={`${t.obsPhotoTag}: ${tagged.map(r => r.name).join(', ')}`} title={t.obsPhotoTag} className={EDITABLE}>
              <span className="flex flex-wrap justify-center gap-x-5 gap-y-1">
                {tagged.map(r => <span key={r.id} className="text-sm italic text-cream/70">{r.name}</span>)}
              </span>
              <Pencil size={14} aria-hidden="true" className="shrink-0 text-cream/60" />
            </button>
          ) : (
            <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1" aria-label={t.obsCornerSpecies}>
              {tagged.map(r => <li key={r.id} className="text-sm italic text-cream/70">{r.name}</li>)}
            </ul>
          )
        ) : onTag && onDelete ? (
          <button type="button" onClick={openTagging} className={`${EDITABLE} text-sm text-cream/60 hover:text-cream`}>
            <Plus size={16} aria-hidden="true" />
            {t.obsPhotoTagAdd}
          </button>
        ) : null)}
      </div>

      {mode === 'delete' && (
        // Over the whole viewport (counter, close button, picture and name stay under it, dimmed): tagging or
        // deleting is finished or cancelled first. The title sits on the line of the counter and the close button, the content a third of the way down, with no card of its own.
        <div
          className="absolute inset-0 z-30 flex items-start justify-center px-4 pt-[33vh] bg-black/80 backdrop-blur-sm"
          onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget && !busy) setMode('view') }}
        >
          <h2 className="absolute top-0 left-0 right-0 px-6 py-4 pointer-events-none">
            <span className="flex h-9 items-center justify-center font-display text-xl font-semibold text-cream">
              {t.obsPhotoDelete}
            </span>
          </h2>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label={t.obsPhotoDelete}
            className="w-full max-w-lg space-y-4 text-center"
          >
            <p className="text-sm text-cream/90">{t.obsPhotoDeleteConfirm}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => run(() => onDelete(photo.id))} disabled={busy} className={OVERLAY_BTN}>{t.obsPhotoDeleteYes}</button>
              <button type="button" onClick={() => setMode('view')} disabled={busy} className={OVERLAY_BTN}>{t.obsSavedKeep}</button>
            </div>
            {error && <p role="alert" className="text-sm text-cream/90 rounded-xl glass-warm px-3 py-2">{photoErrorText(t, error)}</p>}
          </div>
        </div>
      )}
    </div>,
    document.body,
  )
}
