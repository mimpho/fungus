import { Pencil, Plus, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { useApp } from '../../contexts/AppContext'
import { useCornerPhotos } from '../../hooks/useCornerPhotos'
import { PHOTOS_MAX } from '../../lib/cornerKinds'
import { PhotoViewer } from './PhotoViewer'
import { photoErrorText } from './photoErrors'
import { SCROLL_THIN } from './scrollStyles'

/** A file the browser says is an image, or a HEIC/HEIF (often reported with no type at all). */
const isImage = f => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name)

const SLOT = 'shrink-0 w-[150px] aspect-[4/3] rounded-2xl overflow-hidden'
/** The thumbnails row runs edge to edge of its container (negative margin = the container's padding); the first one starts where the content does (the same padding on the row). */
const BLEED = { card: '-mx-4 px-4', dialog: '-mx-6 px-6', form: '-mx-6 px-6' }

/**
 * The corner's photos and the viewer's state in one place, for a parent that needs them beside `CornerPhotos`
 * (the description draws the photos placed in it and opens the same viewer). Pass the result as `shared`.
 */
export function useSharedPhotos(corner, onChanged) {
  const api = useCornerPhotos(corner?.id ?? null, corner?.photo_count, onChanged, corner?.updated_at)
  const [viewing, setViewing] = useState(null)
  return { api, viewing, setViewing }
}

/**
 * The corner's header in the edit form, above the photos: the marked photo as a band (a press opens the viewer on it,
 * where it can stop being the header) with «Cambiar», or, with none, a dashed «Elegir cabecera». Both open a strip
 * with the corner's photos: choosing one makes it the header. With no photo at all the dashed tile is the file
 * chooser (the first photo uploaded is marked by the server). `onView(index)`, `onPick(photo)`, `inputId` of the file input.
 */
function HeaderTile({ photos, working, inputId, onView, onPick, onImageError }) {
  const { t } = useApp()
  const [picking, setPicking] = useState(false)
  const header = photos.find(p => p.is_header) ?? null
  const index = header ? photos.findIndex(p => p.id === header.id) : -1
  const action = 'inline-flex items-center rounded-lg bg-[var(--btn-on-card)] hover:bg-[var(--btn-on-card-hover)] px-3 min-h-[36px] text-sm font-medium text-white transition-colors outline-none focus-visible:ring-2 focus-visible:ring-cream/60'
  const empty = 'flex w-full min-h-[84px] items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-cream/25 text-sm text-cream/80 transition-colors hover:border-cream/40 outline-none focus-within:ring-2 focus-within:ring-cream/40'
  return (
    <div data-testid="header-tile" className="space-y-2 pb-3">
      <h4 className="text-xs font-medium text-cream/70">{t.obsPhotoIsHeader}</h4>
      {header ? (
        <div className="relative min-h-[12rem] aspect-[16/9] sm:aspect-[2/1] overflow-hidden rounded-2xl bg-cream/[0.08]">
          <button
            type="button"
            onClick={() => onView(index)}
            aria-haspopup="dialog"
            aria-label={t.obsPhotoOpen.replace('{n}', index + 1).replace('{total}', photos.length)}
            className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cream/60"
          >
            {header.thumb_url && <img src={header.thumb_url} alt="" decoding="async" onError={onImageError} className="h-full w-full object-cover" />}
          </button>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent" />
          <button type="button" onClick={() => setPicking(p => !p)} aria-expanded={picking} className={`absolute bottom-2 left-3 gap-1.5 ${action}`}><Pencil size={14} aria-hidden="true" />{t.obsHeaderChange}</button>
        </div>
      ) : photos.length > 0 ? (
        <button type="button" onClick={() => setPicking(p => !p)} aria-expanded={picking} className={empty}>
          <Plus size={18} strokeWidth={2} aria-hidden="true" />{t.obsHeaderChoose}
        </button>
      ) : (
        <label htmlFor={inputId} className={`${empty} cursor-pointer ${working ? 'opacity-60' : ''}`}>
          <Plus size={18} strokeWidth={2} aria-hidden="true" />{t.obsHeaderUpload}
        </label>
      )}
      {picking && photos.length > 0 && (
        <div role="group" aria-label={t.obsHeaderPickTitle} onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setPicking(false) } }} className="rounded-xl bg-cream/[0.08] p-3" data-testid="header-picker">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-xs font-medium text-cream/80">{t.obsHeaderPickTitle}</p>
            <button type="button" onClick={() => setPicking(false)} aria-label={t.obsHeaderPickClose} title={t.obsHeaderPickClose} className="rounded-lg p-1.5 text-cream/70 hover:text-cream hover:bg-white/10 outline-none focus-visible:ring-2 focus-visible:ring-cream/40"><X size={16} aria-hidden="true" /></button>
          </div>
          <ul className={`flex gap-2 overflow-x-auto pb-1.5 ${SCROLL_THIN}`}>
            {photos.map(photo => (
              <li key={photo.id} className={`shrink-0 w-[96px] aspect-[4/3] overflow-hidden rounded-lg ${photo.is_header ? 'ring-2 ring-cream' : ''}`}>
                <button
                  type="button"
                  autoFocus={photo.is_header}
                  aria-pressed={photo.is_header}
                  aria-label={photo.description || t.obsHeaderChoose}
                  onClick={() => { setPicking(false); if (!photo.is_header) onPick(photo) }}
                  className="block h-full w-full bg-cream/[0.08] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cream/60"
                >
                  {photo.thumb_url && <img src={photo.thumb_url} alt="" loading="lazy" decoding="async" onError={onImageError} className="h-full w-full object-cover" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/**
 * The photos of a saved corner: a row of thumbnails (up to five, scrolling sideways when narrow)
 * and, while there is room, a dashed «Añadir foto» slot that opens the file chooser (the card and the view draw none for a corner without photos: its first one is added in the edit dialog). Any image
 * format goes (the server converts it and drops the metadata); several files, chosen together or
 * dropped on the section, are uploaded one after another up to the free places, and a notice says
 * how many were left out when there are more than fit. A thumbnail opens the viewer, where the photo's mushrooms
 * are tagged and the photo deleted. Takes the corner's `onChanged` to keep its count and species.
 * `variant` 'card' sits in the corner's card and 'dialog' in its view (the row bleeds to their edges); 'form' is a section of
 * the edit dialog, with the label the other fields have.
 */
export function CornerPhotos({ corner, onChanged, variant = 'dialog', shared = null }) {
  const { t } = useApp()
  const inputId = useId()
  // With `shared` (from `useSharedPhotos`) the list and the viewer belong to the parent, which also draws the photos inside the description
  const own = useCornerPhotos(shared ? null : corner.id, corner.photo_count, onChanged, corner.updated_at)
  const { status, photos, upload, tag, setHeader, describe, remove, refreshUrls } = shared ? shared.api : own
  const [error, setError] = useState(null) // an ObservatoryError
  const [notice, setNotice] = useState(null) // plain text (overflow, skipped files)
  const [progress, setProgress] = useState(null) // { i, total } while a batch uploads
  const [dragging, setDragging] = useState(false)
  const [ownViewing, setOwnViewing] = useState(null) // index of the photo open in the viewer
  const viewing = shared ? shared.viewing : ownViewing
  const setViewing = shared ? shared.setViewing : setOwnViewing
  const photosRef = useRef(photos)
  photosRef.current = photos
  const working = progress !== null
  const free = PHOTOS_MAX - photos.length
  const inForm = variant === 'form'

  /** Uploads the chosen or dropped files one after another, up to the free places. */
  async function addFiles(fileList) {
    if (working) return
    setError(null)
    setNotice(null)
    const images = [...fileList].filter(isImage)
    if (images.length === 0) {
      if (fileList.length > 0) setError({ kind: 'unsupported' })
      return
    }
    const room = Math.max(PHOTOS_MAX - photosRef.current.length, 0)
    if (room === 0) {
      setError({ kind: 'conflict' })
      return
    }
    const batch = images.slice(0, room)
    let done = 0
    let skipped = 0
    let stopped = false
    let lastError = null
    for (let i = 0; i < batch.length; i++) {
      setProgress({ i: i + 1, total: batch.length })
      try {
        await upload(batch[i])
        done++
      } catch (err) {
        // A file the server cannot take (too big, not readable) leaves the others to go on;
        // a full corner, the daily limit, storage or the network failing stops the batch
        if (err?.kind === 'too_large' || err?.kind === 'unsupported') {
          skipped++
          lastError = err
        } else {
          lastError = err
          stopped = true
          break
        }
      }
    }
    setProgress(null)
    const messages = []
    if (images.length > room) {
      messages.push(t.obsPhotoOverflow.replace('{max}', PHOTOS_MAX).replace('{done}', done).replace('{rest}', images.length - batch.length))
    }
    // Skipped files get a count; the reason (or what stopped the batch) is the last error
    if (skipped > 0 && !stopped) messages.push(t.obsPhotoSkipped.replace('{n}', skipped))
    if (lastError) setError(lastError)
    if (messages.length) setNotice(messages.join(' '))
  }

  function onFiles(e) {
    const files = [...e.target.files]
    e.target.value = '' // the same file can be chosen again
    addFiles(files)
  }

  const hasFiles = e => [...(e.dataTransfer?.types ?? [])].includes('Files')
  const dropProps = {
    onDragEnter: e => { if (hasFiles(e)) { e.preventDefault(); setDragging(true) } },
    onDragOver: e => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' } },
    onDragLeave: e => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false) },
    onDrop: e => {
      if (!hasFiles(e)) return
      e.preventDefault()
      setDragging(false)
      addFiles(e.dataTransfer.files)
    },
  }

  // A corner without photos shows nothing in its card or view (no dashed slot taking height): adding the first one is in the edit dialog
  if ((variant === 'card' || variant === 'dialog') && corner.photo_count === 0 && photos.length === 0 && !working) return null

  if (status === 'loading') return <p className="text-sm text-cream/60">{t.obsPhotoLoading}</p>

  return (
    <div {...dropProps} className={`space-y-2 relative rounded-2xl transition-shadow ${dragging ? 'ring-2 ring-cream/50 ring-offset-4 ring-offset-transparent' : ''}`}>
      {dragging && (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-modal/85 text-sm font-medium text-cream pointer-events-none">
          {t.obsPhotoDrop}
        </div>
      )}
      {inForm && (
        <HeaderTile
          photos={photos}
          working={working}
          inputId={inputId}
          onView={setViewing}
          onImageError={refreshUrls}
          onPick={async photo => {
            setError(null)
            try { await setHeader(photo.id, true) } catch (e) { setError(e) }
          }}
        />
      )}
      <div className="flex items-center justify-between gap-3">
        <h4 className={inForm ? 'text-xs font-medium text-cream/70' : 'text-[11px] uppercase tracking-[1.4px] font-medium text-coffee-light'}>{t.obsPhotos}</h4>
        {/* The count of the limit is for the edit form, where photos are added */}
        {inForm && <span className="text-xs text-cream/50">{photos.length} / {PHOTOS_MAX}</span>}
      </div>
      <ul className={`flex gap-2 overflow-x-auto pb-1.5 ${BLEED[variant]} ${SCROLL_THIN}`} aria-label={t.obsPhotos}>
        {photos.map((photo, i) => (
          <li key={photo.id} className={SLOT}>
            <button
              type="button"
              onClick={() => setViewing(i)}
              aria-haspopup="dialog"
              aria-label={t.obsPhotoOpen.replace('{n}', i + 1).replace('{total}', photos.length)}
              className="block w-full h-full bg-cream/[0.08] focus-visible:ring-2 focus-visible:ring-cream/40 outline-none"
            >
              {photo.thumb_url && (
                <img
                  src={photo.thumb_url}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  onError={refreshUrls}
                  className="w-full h-full object-cover"
                />
              )}
            </button>
          </li>
        ))}
        {/* Adding photos is for the edit form: the view only shows them */}
        {free > 0 && inForm && (
          <li className={SLOT}>
            <label
              htmlFor={inputId}
              // `relative`: without it the hidden input is placed against the dialog and widens it
              className={`relative flex flex-col items-center justify-center gap-1.5 w-full h-full border-2 border-dashed border-cream/25 rounded-2xl text-sm text-cream/80 transition-colors focus-within:ring-2 focus-within:ring-cream/40 ${working ? 'opacity-60 cursor-wait' : 'cursor-pointer hover:border-cream/50 hover:text-cream'}`}
            >
              <Plus size={20} strokeWidth={2} aria-hidden="true" />
              {working ? t.obsPhotoUploadingN.replace('{i}', progress.i).replace('{total}', progress.total) : t.obsPhotoAdd}
              {/* Any image (HEIC included): the server reads it, so no format is excluded here */}
              <input
                id={inputId}
                type="file"
                accept="image/*,.heic,.heif"
                multiple
                disabled={working}
                onChange={onFiles}
                className="sr-only"
              />
            </label>
          </li>
        )}
      </ul>
      {notice && <p role="status" className="text-sm text-cream/90 rounded-xl glass-warm px-3 py-2">{notice}</p>}
      {error && <p role="alert" className="text-sm text-cream/90 rounded-xl glass-warm px-3 py-2">{photoErrorText(t, error)}</p>}
      {viewing !== null && photos[viewing] && (
        <PhotoViewer
          photos={photos}
          index={viewing}
          onIndex={setViewing}
          onClose={() => setViewing(null)}
          onTag={tag}
          onHeader={setHeader}
          onDescribe={describe}
          onDelete={async id => {
            await remove(id)
            setViewing(null)
          }}
        />
      )}
    </div>
  )
}
