import { AlignJustify, AlignLeft, AlignRight, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../contexts/AppContext'
import { PHOTO_DESCRIPTION_MAX } from '../../lib/cornerKinds'

const ALIGNS = [['ancho', 'obsMdPhotoFull', AlignJustify], ['izq', 'obsMdPhotoLeft', AlignLeft], ['der', 'obsMdPhotoRight', AlignRight]]

/**
 * The corner's photos as thumbnails, to choose the one the description's editor inserts, and how it sits: full width
 * (the default), or half the width to the left or to the right. A panel under the editor's bar (not a dialog: it has
 * to work inside the full screen editor too). Esc, the × or inserting closes it; Esc is for the picker alone, not for
 * the dialog under it. `current` ({ id, align }) is a photo already in the text under the cursor: the picker starts
 * with it chosen and offers «Aplicar» instead of «Insertar». `onPick(photo, align)` gets the choice. With
 * `onDescribe(photoId, text)` each photo has a line under it for its description (its caption, which the text
 * draws under the photo): it is saved when the line loses the focus or Enter is pressed.
 */
export function PhotoPicker({ photos, current = null, onPick, onClose, onImageError = undefined, onDescribe = null }) {
  const { t } = useApp()
  const ref = useRef(null)
  const [chosen, setChosen] = useState(() => photos.find(p => p.id === current?.id) ?? null)
  const [align, setAlign] = useState(current?.align ?? 'ancho')
  const [drafts, setDrafts] = useState({}) // photo id → the description being written
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    ref.current?.querySelector('button[data-photo]')?.focus({ preventScroll: true })
  }, [])

  async function saveCaption(photo) {
    const text = (drafts[photo.id] ?? photo.description ?? '').trim()
    if (text === (photo.description ?? '')) return
    setFailed(false)
    try {
      await onDescribe(photo.id, text)
      setDrafts(d => { const { [photo.id]: _, ...rest } = d; return rest })
    } catch {
      setFailed(true)
    }
  }

  function onKeyDown(e) {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.stopPropagation()
    onClose()
  }

  return (
    <div ref={ref} role="group" aria-label={t.obsMdPhotoPickTitle} onKeyDown={onKeyDown} data-testid="photo-picker" className="mb-2 rounded-xl bg-cream/[0.08] p-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-cream/80">{t.obsMdPhotoPickTitle}</p>
        <button type="button" onClick={onClose} aria-label={t.obsMdPhotoPickClose} title={t.obsMdPhotoPickClose} className="rounded-lg p-1.5 text-cream/70 hover:text-cream hover:bg-white/10 outline-none focus-visible:ring-2 focus-visible:ring-cream/40">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {photos.map((photo, i) => (
          <li key={photo.id} className="min-w-0 space-y-1">
            <div className={`aspect-[4/3] overflow-hidden rounded-lg ${chosen?.id === photo.id ? 'ring-2 ring-cream' : ''}`}>
              <button
                type="button"
                data-photo={photo.id}
                onClick={() => setChosen(photo)}
                aria-pressed={chosen?.id === photo.id}
                aria-label={t.obsMdPhotoPickItem.replace('{n}', i + 1).replace('{total}', photos.length)}
                className="block h-full w-full bg-cream/[0.08] outline-none focus-visible:ring-2 focus-visible:ring-cream/60"
              >
                {photo.thumb_url && (
                  <img src={photo.thumb_url} alt="" loading="lazy" decoding="async" onError={onImageError} className="h-full w-full object-cover" />
                )}
              </button>
            </div>
            {onDescribe && (
              <input
                type="text"
                value={drafts[photo.id] ?? photo.description ?? ''}
                onChange={e => setDrafts(d => ({ ...d, [photo.id]: e.target.value }))}
                onBlur={() => saveCaption(photo)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); saveCaption(photo) } }}
                maxLength={PHOTO_DESCRIPTION_MAX}
                aria-label={t.obsMdPhotoCaption.replace('{n}', i + 1)}
                placeholder={t.obsMdPhotoCaptionPlaceholder}
                className="w-full rounded-md bg-cream/[0.08] px-2 py-1 text-xs text-cream placeholder:text-cream/40 outline-none focus-visible:ring-2 focus-visible:ring-cream/40"
              />
            )}
          </li>
        ))}
      </ul>
      {failed && <p role="alert" className="mt-2 text-xs text-cream/90">{t.obsMdPhotoCaptionError}</p>}
      <div className="mt-3 flex items-center justify-end gap-2">
        <div role="group" aria-label={t.obsMdPhotoAlign} className="flex items-center gap-0.5">
          {ALIGNS.map(([a, key, Icon]) => (
            <button
              key={a}
              type="button"
              onClick={() => setAlign(a)}
              aria-pressed={align === a}
              aria-label={t[key]}
              title={t[key]}
              className={`rounded-lg p-2 outline-none focus-visible:ring-2 focus-visible:ring-cream/40 transition-colors ${align === a ? 'bg-white/20 text-cream' : 'text-cream/60 hover:text-cream hover:bg-white/10'}`}
            >
              <Icon size={18} aria-hidden="true" />
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={!chosen}
          onClick={() => onPick(chosen, align)}
          className="rounded-lg bg-bar px-4 py-2 text-sm font-medium text-white transition-all hover:bg-bar-hover disabled:opacity-50 disabled:hover:bg-bar outline-none focus-visible:ring-2 focus-visible:ring-cream/60"
        >
          {current ? t.obsMdPhotoApply : t.obsMdPhotoInsert}
        </button>
      </div>
    </div>
  )
}
