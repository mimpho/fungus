import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useApp } from '../../contexts/AppContext'
import { LABEL_MAX_LEN, LABELS_MAX, addLabel, cleanLabel, labelKey, suggestLabels } from '../../lib/cornerLabels'
import { LabelTag } from './LabelTags'

/**
 * The labels field of a corner: tag-shaped pills with a × and, under them, a box. Typing lists the labels the user already
 * has (`vocabulary`, from their other corners) that contain the text, plus «Crear “…”» when it is a new one; Enter or a
 * comma adds what is typed (the highlighted suggestion, if the arrows picked one), Backspace on an empty box takes the last
 * one off. `value` is the list of labels as written; `onChange` gets the new list.
 */
export function CornerLabelPicker({ value, onChange, vocabulary = [], max = LABELS_MAX }) {
  const { t } = useApp()
  const listId = useId()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const rootRef = useRef(null)
  const full = value.length >= max

  const options = useMemo(() => {
    const found = suggestLabels(vocabulary, value, text).slice(0, 8).map(v => ({ label: v.label, count: v.count }))
    const key = labelKey(text)
    const exists = !key || vocabulary.some(v => v.key === key) || value.some(l => labelKey(l) === key)
    return exists ? found : [...found, { label: cleanLabel(text), create: true }]
  }, [vocabulary, value, text])

  useEffect(() => {
    if (!open) return undefined
    const onDown = e => { if (!rootRef.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  function add(label) {
    const next = addLabel(value, label, vocabulary)
    setText('')
    setActive(-1)
    if (next) onChange(next)
  }
  const remove = label => onChange(value.filter(l => l !== label))

  function onKeyDown(e) {
    const move = step => {
      if (!options.length) return
      e.preventDefault()
      setOpen(true)
      setActive(a => (a < 0 ? (step > 0 ? 0 : options.length - 1) : Math.min(options.length - 1, Math.max(0, a + step))))
    }
    if (e.key === 'ArrowDown') move(1)
    else if (e.key === 'ArrowUp') move(-1)
    else if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault() // never submits the form
      const picked = active >= 0 ? options[active]?.label : text
      if (picked) add(picked)
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation() // closes the list only, not the dialog
      setOpen(false)
    } else if (e.key === 'Backspace' && !text && value.length) {
      remove(value[value.length - 1])
    }
  }

  const showList = open && !full && options.length > 0

  return (
    <div ref={rootRef} className="flex flex-col gap-3">
      {full ? (
        <p className="text-xs text-cream/60">{t.obsLabelsFull.replace('{n}', max)}</p>
      ) : (
        <div className="relative">
          <input
            type="text"
            role="combobox"
            aria-label={t.obsLabelsSearch}
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            maxLength={LABEL_MAX_LEN}
            value={text}
            placeholder={t.obsLabelsPlaceholder}
            onChange={e => { setText(e.target.value.replace(/,/g, '')); setOpen(true); setActive(-1) }}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onKeyDown={onKeyDown}
            className="w-full rounded-xl bg-cream/[0.08] px-3 py-2.5 text-base md:text-sm text-cream placeholder:text-cream/40 outline-none focus-visible:ring-2 focus-visible:ring-cream/30 transition-colors"
          />
          {showList && (
            <ul id={listId} role="listbox" aria-label={t.obsLabelsSearch} className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-72 overflow-auto rounded-xl bg-modal shadow-xl ring-1 ring-cream/10 py-1">
              {options.map((o, i) => (
                <li
                  key={o.create ? `new-${o.label}` : o.label}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onPointerDown={e => e.preventDefault()}
                  onClick={() => add(o.label)}
                  onMouseEnter={() => setActive(i)}
                  className={`flex items-baseline justify-between gap-3 px-3 py-2 text-sm text-cream cursor-pointer ${i === active ? 'bg-white/10' : ''}`}
                >
                  <span className="truncate">{o.create ? t.obsLabelsCreate.replace('{name}', o.label) : `#${o.label}`}</span>
                  {!o.create && <span className="shrink-0 text-xs text-cream/55">{o.count}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={t.obsLabels} data-testid="label-pills">
          {value.map(l => <LabelTag key={l} label={l} onRemove={remove} />)}
        </ul>
      )}
    </div>
  )
}
