import { useApp } from '../../../contexts/AppContext'
import { WIND_VALUES } from '../../../lib/meteoLayers'

/**
 * Which of the day's wind figures the map paints: Media · Racha, one pressed at a time. The same look as
 * temperature's presets. The arrows do not change with it.
 */
export function WindPresets({ value, onChange }) {
  const { t } = useApp()
  return (
    <div role="group" aria-label={t.obsMeteoWindValue} className="flex gap-2">
      {WIND_VALUES.map(v => {
        const on = v.id === value
        return (
          <button
            key={v.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(v.id)}
            className={`flex-1 h-[44px] rounded-full border-2 text-sm text-cream outline-none focus-visible:ring-2 focus-visible:ring-cream/50 ${on ? 'border-[var(--nav-active)] font-semibold' : 'border-cream/[0.08] font-medium hover:border-cream/20'}`}
          >
            {t[v.label]}
          </button>
        )
      })}
    </div>
  )
}
