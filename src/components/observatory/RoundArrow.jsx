/**
 * A round ‹ or › button of the zone's cards (the weather's days, the calendar's months). At an end it
 * keeps its place and the focus: `aria-disabled`, not `disabled`.
 */
export function RoundArrow({ label, back = false, off, onClick }) {
  return (
    <button type="button" aria-label={label} title={label} aria-disabled={off} onClick={off ? undefined : onClick}
      className={`w-[44px] h-[44px] shrink-0 rounded-full border border-cream/[0.3] bg-cream/[0.05] flex items-center justify-center text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-cream ${off ? 'opacity-35 cursor-default' : 'cursor-pointer hover:bg-cream/[0.12]'}`}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
      </svg>
    </button>
  )
}
