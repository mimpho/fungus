import { useId } from 'react'

/**
 * Control segmentado: two or more choices side by side, one of them on. A radio group underneath
 * (arrows move between the options). `options`: [{ value, label }]. The chosen one is always the site's olive (`bg-bar`, as «Guardar cambios»), whichever it is
 * (the colour says «this is the state», not «this is the good one»).
 */
export function SegmentedControl({ value, onChange, options, label, className = '' }) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className={`inline-flex rounded-lg bg-cream/[0.09] p-0.5 ${className}`}>
      {options.map(o => {
        const on = o.value === value
        return (
          <label
            key={String(o.value)}
            className={`cursor-pointer select-none rounded-md px-3 py-1 text-xs font-medium transition-colors focus-within:ring-2 focus-within:ring-cream/40 ${
              on ? 'bg-bar text-white' : 'text-cream/60 hover:text-cream'
            }`}
          >
            <input
              type="radio"
              name={name}
              value={String(o.value)}
              checked={on}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        )
      })}
    </div>
  )
}
