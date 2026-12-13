// A filter that is on, with its × to take it off: the same olive as the chosen chip of the filter panel
export function ActiveFilterChip({ label, emoji, onRemove }) {
  return (
    <span className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium bg-bar text-white">
      {emoji && <span>{emoji}</span>}
      {label}
      <button type="button" onClick={onRemove} aria-label={`× ${label}`}
        className="-mr-1.5 -my-1 w-6 h-6 flex items-center justify-center rounded-full hover:bg-white/15 transition-all text-xl leading-none">
        ×
      </button>
    </span>
  )
}
