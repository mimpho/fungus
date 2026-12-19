import { Bold, CornerDownLeft, Eye, Heading1, Heading2, Heading3, Image as ImageIcon, Italic, LayoutTemplate, Lightbulb, Link as LinkIcon, List, ListOrdered, Maximize2, Minimize2, Minus, OctagonAlert, Pencil, Quote, Redo2, Smile, Table as TableIcon, TriangleAlert, Undo2 } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../../contexts/AppContext'
import { useScopedBackClose } from '../../hooks/useBackClose'
import { useDialogFocus } from '../../hooks/useDialogFocus'
import { canRedo, canUndo, current, newHistory, record, redo, undo } from '../../lib/editHistory'
import { stickerToken } from '../../lib/cornerStickers'
import { callout, findImageAt, findImageById, insertBlock, insertInline, insertPhoto, link, prefixLines, setImageAlign, table, wrap } from '../../lib/markdownEdit'
import { CLEAR_MARK } from '../../lib/markdownSafe'
import { Tabs } from '../ui/Tabs'
import { Markdown } from './Markdown'
import { PhotoPicker } from './PhotoPicker'
import { StickerPicker } from './StickerPicker'
import { dialogsAboveCount, useDialogAboveObsModal } from './ObsModal'

const TOOL = 'p-2 rounded-lg text-cream/70 hover:text-cream hover:bg-white/10 disabled:opacity-40 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-cream/40'
const NOTICE_MS = 3500

/**
 * The editor over the whole screen: a dialog above the Observatory's own (same as the photo viewer), closed
 * by its button, by Esc or by the browser's back. Esc is for this dialog only, not for the one under it.
 */
function Fullscreen({ title, onClose, children }) {
  const ref = useRef(null)
  useDialogAboveObsModal()
  useDialogFocus(ref)
  useScopedBackClose(true, onClose)
  useEffect(() => {
    const onKey = e => {
      if (e.key !== 'Escape' || dialogsAboveCount() > 1) return
      e.stopPropagation()
      onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} data-obs-dialog="" className="fixed inset-0 z-[250] flex flex-col outline-none text-cream" style={{ background: 'var(--modal-surface)', paddingTop: 'var(--safe-top)', paddingBottom: 'var(--safe-bottom)' /* the camera cut-out and the gesture bar of the installed app */ }}>
      {children}
    </div>,
    document.body,
  )
}

/**
 * A textarea that writes markdown, with a bar of buttons (bold, italic, title, lists, link), a preview and a full
 * screen mode. The buttons only write standard markdown into the text, so typing the syntax by hand gives the same;
 * Ctrl/Cmd+B, I and K do the same as their buttons. At the limit of characters a notice says so for a few seconds
 * (the buttons that would add marks do nothing; the ones that take them off still work). `photos` is the corner's
 * list: it feeds «Insertar foto» (a picker: the photo, how it sits, then `![](foto:<id>)` at the cursor) and the preview; `null` is a corner
 * not saved yet, whose photos cannot exist, and the button says so. `onDescribePhoto(photoId, text)` saves a photo's
 * description (its caption) from the picker. `fieldClass` is the textarea's own look (the form's).
 */
export function MarkdownEditor({ id, value, onChange, maxLength, placeholder, rows = 6, fieldClass, photos = null, onDescribePhoto = null }) {
  const { t } = useApp()
  const ref = useRef(null)
  const pending = useRef(null) // the selection to put back once React has written the new text
  const noticeTimer = useRef(null)
  const [mode, setMode] = useState('write') // 'write' | 'preview'
  const [full, setFull] = useState(false)
  const [notice, setNotice] = useState(null)
  const [picking, setPicking] = useState(false)
  const [stickering, setStickering] = useState(false)
  const [caret, setCaret] = useState({ start: 0, end: 0 }) // the last selection in the textarea: the photo buttons act on its line
  const [history, setHistory] = useState(() => newHistory({ text: value, start: 0, end: 0 }))

  useEffect(() => () => clearTimeout(noticeTimer.current), [])

  useLayoutEffect(() => {
    const area = ref.current
    if (!pending.current || !area) return
    const { start, end } = pending.current
    pending.current = null
    area.focus({ preventScroll: true })
    area.setSelectionRange(start, end)
  }, [value, full, mode])

  function say(text) {
    setNotice(text)
    clearTimeout(noticeTimer.current)
    noticeTimer.current = setTimeout(() => setNotice(null), NOTICE_MS)
  }
  const limitNotice = () => say(t.obsMdLimit.replace('{max}', maxLength))

  /** Applies one of the pure edits to the text and the selection. */
  function apply(edit) {
    const area = ref.current
    if (!area) return
    const result = edit({ text: value, start: area.selectionStart, end: area.selectionEnd })
    if (result.refused) {
      limitNotice()
      return
    }
    if (result.text === value && result.start === area.selectionStart && result.end === area.selectionEnd) return
    pending.current = { start: result.start, end: result.end }
    if (result.text !== value) {
      setHistory(h => record(h, result))
      onChange(result.text)
    }
    else {
      pending.current = null
      area.setSelectionRange(result.start, result.end)
    }
  }

  const bold = () => apply(s => wrap(s, '**', '**', t.obsMdBold, maxLength))
  const italic = () => apply(s => wrap(s, '*', '*', t.obsMdItalic, maxLength))
  const h1 = () => apply(s => prefixLines(s, 'h1', maxLength))
  const h2 = () => apply(s => prefixLines(s, 'h2', maxLength))
  const h3 = () => apply(s => prefixLines(s, 'h3', maxLength))
  const bullets = () => apply(s => prefixLines(s, 'bullet', maxLength))
  const numbers = () => apply(s => prefixLines(s, 'number', maxLength))
  const quote = () => apply(s => prefixLines(s, 'quote', maxLength))
  const addLink = () => apply(s => link(s, t.obsMdLinkText, maxLength))
  const addRule = () => apply(s => insertBlock(s, '---', maxLength))
  const addClear = () => apply(s => insertBlock(s, CLEAR_MARK, maxLength))
  const addTable = () => apply(s => table(s, [t.obsMdTableCol1, t.obsMdTableCol2], maxLength))
  const addTip = () => apply(s => callout(s, 'consejo', t.obsMdCalloutText, maxLength))
  const addWarning = () => apply(s => callout(s, 'aviso', t.obsMdCalloutText, maxLength))
  const addDanger = () => apply(s => callout(s, 'peligro', t.obsMdCalloutText, maxLength))
  // The corner's skeleton goes in at the cursor, after what is already written: it never replaces anything
  const addTemplate = () => apply(s => insertBlock(s, t.obsMdTemplateBody, maxLength))

  // The button is not disabled for a corner without photos: a disabled one says nothing on a phone, this one explains
  function openPicker() {
    if (photos === null) say(t.obsMdPhotoUnsaved)
    else if (photos.length === 0) say(t.obsMdPhotoNone)
    else setPicking(p => !p)
  }
  // With the cursor on a photo's line the picker changes that photo (which one, how it sits); otherwise it adds one
  function pickPhoto(photo, align) {
    setPicking(false)
    apply(s => (image ? setImageAlign(s, align, maxLength, photo.id) : insertPhoto(s, photo.id, maxLength, align)))
  }
  const image = findImageAt(value, caret.start)

  /** Double click on the preview: back to writing, with the cursor on the photo that was clicked (its token selected), or where it was. */
  function editFromPreview(e) {
    const id = Number(e.target.closest?.('[data-photo-id]')?.dataset.photoId)
    const token = id ? findImageById(value, id) : null
    pending.current = token ? { start: token.from, end: token.to } : { start: caret.start, end: caret.end }
    if (token) setCaret(pending.current)
    setMode('write')
  }

  // The sticker goes in the line, at the cursor (beside a title it makes the title's picture)
  function pickSticker(id) {
    setStickering(false)
    apply(s => insertInline(s, stickerToken(id), maxLength))
  }

  // Out of the writing tab there is nothing to insert into
  useEffect(() => { if (mode !== 'write') { setPicking(false); setStickering(false) } }, [mode])

  /** Goes to another step of the history: the text and the selection as they were. */
  function travel(go) {
    const next = go(history)
    if (next === history) return
    const state = current(next)
    setHistory(next)
    pending.current = { start: state.start, end: state.end }
    onChange(state.text)
  }
  const undoStep = () => travel(undo)
  const redoStep = () => travel(redo)

  function toggleFull(next) {
    const area = ref.current
    if (area) pending.current = { start: area.selectionStart, end: area.selectionEnd }
    setFull(next)
  }

  function onKeyDown(e) {
    const mod = e.metaKey || e.ctrlKey
    if (mod && !e.altKey && (!e.shiftKey || e.key.toLowerCase() === 'z')) {
      const key = e.key.toLowerCase()
      if (key === 'z' || key === 'y') {
        e.preventDefault()
        if (key === 'y' || e.shiftKey) redoStep()
        else undoStep()
        return
      }
      const action = { b: bold, i: italic, k: addLink }[key]
      if (action) {
        e.preventDefault()
        action()
        return
      }
    }
    // A key that would write a character, with the text full and nothing selected to replace
    const writes = !mod && !e.altKey && (e.key.length === 1 || e.key === 'Enter')
    if (writes && maxLength > 0 && value.length >= maxLength && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) limitNotice()
  }

  function onPaste(e) {
    const area = e.currentTarget
    const pasted = e.clipboardData?.getData('text')?.length ?? 0
    if (maxLength > 0 && value.length - (area.selectionEnd - area.selectionStart) + pasted > maxLength) limitNotice()
  }

  function onText(e) {
    const next = e.target.value
    onChange(next)
    setHistory(h => record(h, { text: next, start: e.target.selectionStart, end: e.target.selectionEnd }, { typing: true, now: Date.now() }))
    if (maxLength > 0 && next.length >= maxLength && value.length < maxLength) limitNotice()
  }

  const tools = [
    [t.obsMdBold, Bold, bold], [t.obsMdItalic, Italic, italic],
    [t.obsMdH1, Heading1, h1], [t.obsMdH2, Heading2, h2], [t.obsMdTitle, Heading3, h3],
    [t.obsMdBullets, List, bullets], [t.obsMdNumbers, ListOrdered, numbers], [t.obsMdLink, LinkIcon, addLink], [t.obsMdTable, TableIcon, addTable], [t.obsMdQuote, Quote, quote],
    [t.obsMdCalloutTip, Lightbulb, addTip], [t.obsMdCalloutWarning, TriangleAlert, addWarning], [t.obsMdCalloutDanger, OctagonAlert, addDanger],
    [t.obsMdPhoto, ImageIcon, openPicker],
    [t.obsMdSticker, Smile, () => setStickering(s => !s)],
    [t.obsMdClear, CornerDownLeft, addClear], [t.obsMdRule, Minus, addRule],
    [t.obsMdTemplate, LayoutTemplate, addTemplate],
  ]
  const writing = mode === 'write'
  const nearLimit = maxLength > 0 && value.length >= maxLength * 0.8

  const bar = (
    <>
    <div className="flex items-center gap-2">
      {/* The format buttons scroll sideways when they do not fit; the mode and full screen buttons stay in view */}
      <div role="toolbar" aria-label={t.obsMdToolbar} className="flex min-w-0 flex-1 items-center gap-0.5 -ml-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>button]:shrink-0">
        <button type="button" onClick={undoStep} disabled={!writing || !canUndo(history)} aria-label={t.obsMdUndo} title={`${t.obsMdUndo} (Ctrl+Z)`} className={TOOL}>
          <Undo2 size={18} aria-hidden="true" />
        </button>
        <button type="button" onClick={redoStep} disabled={!writing || !canRedo(history)} aria-label={t.obsMdRedo} title={`${t.obsMdRedo} (Ctrl+Shift+Z)`} className={TOOL}>
          <Redo2 size={18} aria-hidden="true" />
        </button>
        <span aria-hidden="true" className="mx-1 h-5 w-px bg-cream/15" />
        {tools.map(([label, Icon, run]) => (
          <button key={label} type="button" onClick={run} disabled={!writing} aria-label={label} title={label} className={TOOL}>
            <Icon size={18} aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => toggleFull(!full)}
          aria-label={full ? t.obsMdExitFullscreen : t.obsMdFullscreen}
          title={full ? t.obsMdExitFullscreen : t.obsMdFullscreen}
          className={TOOL}
        >
          {full ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
        </button>
        <Tabs
          size="sm"
          track="var(--ui-pill-bg)"
          selected={mode}
          onChange={setMode}
          options={[
            { id: 'write', icon: <Pencil size={16} aria-hidden="true" />, ariaLabel: t.obsMdWrite },
            { id: 'preview', icon: <Eye size={16} aria-hidden="true" />, ariaLabel: t.obsMdPreview },
          ]}
        />
      </div>
    </div>
    {stickering && <div className="mt-2"><StickerPicker onPick={pickSticker} onClose={() => setStickering(false)} /></div>}
    {picking && photos?.length > 0 && <div className="mt-2"><PhotoPicker photos={photos} current={image} onDescribe={onDescribePhoto} onPick={pickPhoto} onClose={() => setPicking(false)} /></div>}
    </>
  )

  const area = writing ? (
    <textarea
      ref={ref}
      id={id}
      rows={full ? undefined : rows}
      value={value}
      onChange={onText}
      onSelect={e => setCaret({ start: e.target.selectionStart, end: e.target.selectionEnd })}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      maxLength={maxLength}
      placeholder={placeholder}
      autoFocus={full}
      className={`${fieldClass} ${full ? 'h-full resize-none focus-visible:!ring-0' : 'resize-y'}`}
    />
  ) : (
    <div data-testid="md-preview" onDoubleClick={editFromPreview} title={t.obsMdPreviewDouble} className={`${fieldClass} ${full ? 'h-full overflow-y-auto' : 'min-h-[9rem]'}`} style={full ? undefined : { minHeight: `${rows * 1.6}rem` }}>
      {value.trim()
        ? <Markdown text={value} photos={photos} />
        : <p className="text-cream/50">{t.obsMdPreviewEmpty}</p>}
    </div>
  )

  const foot = (
    <>
    {notice && (
      <p role="status" className="mt-2 rounded-lg px-3 py-2 text-xs text-amber-200 bg-amber-500/20 ring-1 ring-amber-400/40">
        {notice}
      </p>
    )}
    <p className="mt-1.5 flex items-start justify-between gap-3 text-[11px] text-cream/50">
      <span>{t.obsMdHint}</span>
      <span className={`shrink-0 tabular-nums ${nearLimit ? 'text-amber-200' : ''}`}>{value.length} / {maxLength}</span>
    </p>
    </>
  )

  if (full) {
    return (
      <>
        <div className="flex items-center justify-between gap-3 rounded-lg bg-cream/[0.08] px-3 py-2.5 text-sm text-cream/70">
          <span>{t.obsMdEditingFull}</span>
          <button type="button" onClick={() => toggleFull(false)} className="underline underline-offset-2 text-cream hover:text-white">{t.obsMdExitFullscreen}</button>
        </div>
        <Fullscreen title={t.obsSaveNotes} onClose={() => toggleFull(false)}>
          <div className="shrink-0 border-b border-cream/10 px-4 sm:px-6 py-3">
            <div className="mx-auto w-full max-w-3xl">{bar}</div>
          </div>
          <div className="relative flex-1 min-h-0 px-4 sm:px-6 py-4 flex flex-col">
            <div className="relative mx-auto w-full max-w-3xl flex-1 min-h-0">
              {area}
            </div>
            <div className="mx-auto w-full max-w-3xl">{foot}</div>
          </div>
        </Fullscreen>
      </>
    )
  }

  return (
    <div className="relative">
      <div className="mb-2">{bar}</div>
      <div className="relative">
        {area}
      </div>
      {foot}
    </div>
  )
}
