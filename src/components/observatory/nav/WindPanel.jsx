import { useApp } from '../../../contexts/AppContext'
import { fill } from '../../../lib/thermometer'
import { DEFAULT_WIND_VALUE, WIND_SCALES, WIND_VALUES } from '../../../lib/meteoLayers'
import { DayBar, layerDays } from '../DayBar'
import { InfoTip } from '../InfoTip'
import { ObservatoryNotice } from '../ObservatoryNotice'
import { LayerLegend } from './LayerLegend'
import { WindPresets } from './WindPresets'

const HATCH_SWATCH = {
  backgroundImage: 'repeating-linear-gradient(135deg, var(--meteo-rain-hatch-dark) 0 2px, var(--meteo-rain-hatch-light) 2px 4px, transparent 4px 7px)',
}

/**
 * Viento, the Meteo tab's wind on one day: which value is painted (Media · Racha), the day with the unit
 * and the help beside it, the shared day bar with its weekly band, the legend of the value's own scale,
 * and what the layer is doing (loading, error, no data). A day before the first one with figures says
 * since when they are stored. `layer` is the useWindLayer state; `value` / `onValue` the value shown;
 * `date` the day asked for (null = the last day with data) and `onDateChange` how the bar changes it.
 * `layerOn`: the layer is switched on, so a missing answer means it is on its way.
 */
export function WindPanel({ layer, value, onValue, date = null, onDateChange, layerOn = false }) {
  const { t, lang } = useApp()
  const status = layerOn ? layer.status : 'idle'
  // While another day loads, the map keeps the previous picture; the day and the tag here are of what is asked now
  const answer = status === 'ready' ? layer.data : null
  const days = layerDays(layerOn ? layer.data : null)
  const shown = WIND_VALUES.find(v => v.id === value) ?? WIND_VALUES.find(v => v.id === DEFAULT_WIND_VALUE)
  const scale = WIND_SCALES[shown.id]
  const day = answer?.date ?? date ?? days.lastDate
  // Before the answer only a day from today on is known to include forecast
  const forecast = answer ? answer.includes_forecast : day >= days.forecastFrom
  const cells = answer?.date ? answer.cells : []
  const gaps = cells.filter(c => c.status === 'no_data').length
  const nothing = Boolean(answer) && (!answer.date || (cells.length > 0 && gaps === cells.length))
  const since = answer?.data_from && day < answer.data_from ? answer.data_from : null

  return (
    <div className="px-1 flex flex-col gap-3" role="group" aria-label={t.obsLayerWind}>
      <WindPresets value={shown.id} onChange={onValue} />
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-[14px] font-semibold text-cream" data-testid="wind-title">
          {fill(t[shown.title], { dia: day }, lang)}
        </span>
        <span className="shrink-0 inline-flex items-center gap-0.5 whitespace-nowrap text-[11px] text-cream/80">
          {scale.unit}
          <InfoTip label={t.obsMeteoWindInfo} align="right" floating className="-my-1.5">
            <span className="block">{t.obsMeteoWindMapNote}</span>
            <span className="block mt-1.5">{t.obsDayChartWindNote}</span>
          </InfoTip>
        </span>
      </div>
      <div className="flex flex-col gap-3" aria-live="polite">
        {status === 'error' ? (
          <ObservatoryNotice error={layer.error} onRetry={layer.retry} />
        ) : (
          <>
            {/* The day and the legend are there before the data (and with Meteo off, dimmed by the panel) */}
            <DayBar weeks={layerOn ? { layer: 'wind' } : null} forecastNote={forecast ? t.obsMeteoRainIncludesForecast : null} lastDate={days.lastDate} maxDate={days.maxDate} forecastFrom={days.forecastFrom} date={date} onChange={onDateChange} />
            <LayerLegend scale={scale} className={`transition-opacity ${layerOn && !answer ? 'opacity-60' : ''}`} />
            {gaps > 0 && (
              <p className="flex items-center justify-end gap-1.5 -mt-1 text-[11px] text-cream/80" data-testid="wind-legend-gaps">
                <span aria-hidden="true" className="w-[22px] h-[10px] rounded-[3px]" style={HATCH_SWATCH} />
                {t.obsMeteoRainNoDataKey}
              </p>
            )}
            {status === 'loading' && !layer.data && <p className="text-xs text-cream/80" role="status">{t.obsMeteoWindLoading}</p>}
            {since && <p className="text-xs text-cream/80" data-testid="wind-since">{fill(t.obsMeteoWindSince, { dia: since }, lang)}</p>}
            {nothing && !since && <p className="text-xs text-cream/80">{t.obsMeteoWindNoData}</p>}
          </>
        )}
      </div>
    </div>
  )
}
