import { useApp } from '../../contexts/AppContext'

// The tag's outline is the `.label-tag-shape` mask (styles.css): a pointed left side and a rectangular right side, all corners rounded

/**
 * One label of the user's own: the tag shape, a «#» and the text. `onRemove` adds a × (the edit form); `onSelect` makes the
 * label a button (the dialog's: it opens «Mis rincones» filtered by it) that lights up under the pointer.
 */
export function LabelTag({ label, onRemove = null, onSelect = null, size = 'md', onGround = false }) {
  const { t } = useApp()
  const small = size === 'sm'
  return (
    <li className={`inline-flex max-w-full items-center label-tag-shape ${onGround ? 'bg-[var(--label-tag-ground-bg)]' : 'bg-[var(--label-tag-bg)]'} text-[var(--label-tag-ink)] ${onSelect ? `transition-colors ${onGround ? 'hover:bg-[var(--label-tag-ground-bg-hover)] focus-within:bg-[var(--label-tag-ground-bg-hover)]' : 'hover:bg-[var(--label-tag-bg-hover)] focus-within:bg-[var(--label-tag-bg-hover)]'}` : ''} ${small ? 'shrink-0 py-1 pl-[15px] text-xs' : 'py-1 pl-[17px] text-sm'} ${onRemove ? 'pr-1' : small ? 'pr-2.5' : 'pr-3'}`} data-testid="label-tag">
      {onSelect ? (
        <button type="button" onClick={() => onSelect(label)} title={t.obsLabelOpen.replace('{name}', label)} aria-label={t.obsLabelOpen.replace('{name}', label)} className="inline-flex min-w-0 items-center outline-none">
          <span aria-hidden="true" className="mr-0.5 text-[var(--label-tag-mark)]">#</span>
          <span className="truncate whitespace-nowrap">{label}</span>
        </button>
      ) : (
        <>
          <span aria-hidden="true" className="mr-0.5 text-[var(--label-tag-mark)]">#</span>
          <span className="truncate whitespace-nowrap">{label}</span>
        </>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={() => onRemove(label)}
          aria-label={t.obsLabelRemove.replace('{name}', label)}
          className="ml-1 shrink-0 w-6 h-6 flex items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/15 transition-colors"
        >
          <svg width="10" height="10" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      )}
    </li>
  )
}

/**
 * The corner's labels. `max`: show that many and «+N» for the rest (the summaries); `size` 'sm' is one line that does not wrap;
 * `onSelect(label)` makes each one a button; `onGround`: over the ground colour (the briefs), where they are a dark veil, not olive.
 * Nothing is drawn for no labels.
 */
export function LabelTags({ labels, max = null, size = 'md', className = '', onSelect = null, onGround = false }) {
  const { t } = useApp()
  if (!labels?.length) return null
  const shown = max ? labels.slice(0, max) : labels
  const more = labels.length - shown.length
  return (
    <ul className={`flex gap-2 ${size === 'sm' ? `flex-nowrap overflow-hidden` : 'flex-wrap'} ${className}`} aria-label={t.obsLabels} data-testid="label-tags">
      {shown.map(l => <LabelTag key={l} label={l} size={size} onSelect={onSelect} onGround={onGround} />)}
      {more > 0 && <li className={`shrink-0 self-center text-cream/70 ${size === 'sm' ? 'text-xs' : 'text-sm'}`} data-testid="label-more">+{more}</li>}
    </ul>
  )
}
