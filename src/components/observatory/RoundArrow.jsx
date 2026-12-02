/**
 * A round ‹ or › button, the same everywhere in the zone: the weather's days, the calendar's months and the day bar.
 * No border; the arrow is a sharp chevron (about 74° at the tip). At an end it
 * keeps its place and the focus: `aria-disabled`, not `disabled`.
 */
export function RoundArrow({ label, back = false, off, onClick }) {
  return (
    <button type="button" aria-label={label} title={label} aria-disabled={off} onClick={off ? undefined : onClick}
      className={`w-[44px] h-[44px] shrink-0 rounded-full bg-[var(--btn-round)] flex items-center justify-center text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-cream ${off ? 'opacity-35 cursor-default' : 'cursor-pointer hover:bg-[var(--btn-round-hover)]'}`}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={back ? 'M14 4l-6 8 6 8' : 'M10 4l6 8-6 8'} />
      </svg>
    </button>
  )
}
