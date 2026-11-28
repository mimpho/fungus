import { useApp } from '../../../contexts/AppContext'
import { TEMPERATURE_VALUES } from '../../../lib/meteoLayers'

/**
 * Which of the day's temperatures the map paints: Máx · Media · Mín, one pressed at a time. Outlined like
 * rain's presets: a choice inside the layer, which weighs less than the layer's own segments above.
 */
export function TemperaturePresets({ value, onChange }) {
  const { t } = useApp()
  return (
    <div role="group" aria-label={t.obsMeteoTempValue} className="flex gap-2">
      {TEMPERATURE_VALUES.map(v => {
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
