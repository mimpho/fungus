import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useApp } from '../../contexts/AppContext'
import { STICKER_IDS, stickerName } from '../../lib/cornerStickers'
import { Sticker } from './Stickers'

/**
 * The stickers as a grid under the editor's bar (a panel, not a dialog, so it works inside the full screen editor too).
 * A tap inserts `![](sticker:<id>)` at the cursor and closes it; Esc or the × closes it alone, not the dialog under it.
 */
export function StickerPicker({ onPick, onClose }) {
  const { t, lang } = useApp()
  const ref = useRef(null)

  useEffect(() => {
    ref.current?.querySelector('button[data-sticker-pick]')?.focus({ preventScroll: true })
  }, [])

  function onKeyDown(e) {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.stopPropagation()
    onClose()
  }

  return (
    <div ref={ref} role="group" aria-label={t.obsMdStickerTitle} onKeyDown={onKeyDown} data-testid="sticker-picker" className="mb-2 rounded-xl bg-cream/[0.08] p-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-cream/80">{t.obsMdStickerTitle}</p>
        <button type="button" onClick={onClose} aria-label={t.obsMdPhotoPickClose} title={t.obsMdPhotoPickClose} className="rounded-lg p-1.5 text-cream/70 hover:text-cream hover:bg-white/10 outline-none focus-visible:ring-2 focus-visible:ring-cream/40">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <ul className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
        {STICKER_IDS.map(id => (
          <li key={id} className="min-w-0">
            <button
              type="button"
              data-sticker-pick={id}
              onClick={() => onPick(id)}
              title={stickerName(id, lang)}
              aria-label={stickerName(id, lang)}
              className="flex w-full flex-col items-center gap-1 rounded-lg p-1.5 text-cream/75 hover:bg-white/10 hover:text-cream outline-none focus-visible:ring-2 focus-visible:ring-cream/40"
            >
              <Sticker id={id} size={44} decorative />
              <span className="line-clamp-2 text-center text-[10px] leading-tight">{stickerName(id, lang)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
