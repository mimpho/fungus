import { useApp } from '../../../contexts/AppContext'
import { METEO_LAYERS, canOpenLayer } from '../../../lib/meteoLayers'

const FOCUS = 'outline-none focus-visible:ring-2 focus-visible:ring-cream/50'

/**
 * The Meteo tab's content: the segmented control Condiciones · Lluvia · Temp. · Viento and the chosen
 * segment's controls. A layer that is not ready carries «Pronto» and `aria-disabled`, and only a
 * development build opens it (src/lib/meteoLayers.js). `conditions` is the Condiciones content (species
 * field, day bar, legend), `rain` Lluvia's (RainPanel), `temperature` Temp.'s (TemperaturePanel) and
 * `wind` Viento's (WindPanel). `hiddenNote`: a line over a layer saying why the map does not draw it
 * (Hábitat · De la seta is shown).
 */
export function MeteoPanel({ kind, onKind, conditions, rain, temperature, wind, hiddenNote = null }) {
  const { t } = useApp()
  const panels = { conditions, rain, temperature, wind }
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label={t.obsMeteoKind} className="flex gap-[2px] p-[3px] rounded-[10px] bg-cream/[0.08]">
        {METEO_LAYERS.map(l => {
          const selected = l.id === kind
          const open = canOpenLayer(l)
          return (
            <button
              key={l.id}
              type="button"
              aria-pressed={selected}
              aria-disabled={l.ready ? undefined : true}
              aria-label={l.ready ? t[l.label] : `${t[l.label]} · ${t.obsLayerSoon}`}
              onClick={() => { if (open && !selected) onKind(l.id) }}
              className={`relative flex-auto min-w-0 px-1.5 h-[44px] rounded-lg flex flex-col items-center justify-center text-[13px] leading-tight ${FOCUS} ${selected ? 'bg-[var(--nav-active)] text-white font-semibold' : l.ready ? 'text-cream/80 font-medium hover:text-cream' : `text-cream/50 font-medium ${open ? 'hover:text-cream/80' : 'cursor-default'}`}`}
            >
              <span className="truncate max-w-full">{t[l.short]}</span>
              {!l.ready && <span aria-hidden="true" className="text-[10px] uppercase tracking-wide opacity-80">{t.obsLayerSoon}</span>}
            </button>
          )
        })}
      </div>
      {hiddenNote && (
        <p role="status" data-testid="meteo-hidden-note" className="px-3 py-2 rounded-lg bg-cream/[0.08] text-[13px] leading-snug text-cream">{hiddenNote}</p>
      )}
      {panels[kind]}
    </div>
  )
}
