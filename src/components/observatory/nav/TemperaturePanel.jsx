import { useApp } from '../../../contexts/AppContext'
import { fill } from '../../../lib/thermometer'
import { DEFAULT_TEMPERATURE_VALUE, TEMPERATURE_SCALE, TEMPERATURE_VALUES } from '../../../lib/meteoLayers'
import { DayBar, layerDays } from '../DayBar'
import { InfoTip } from '../InfoTip'
import { ObservatoryNotice } from '../ObservatoryNotice'
import { LayerLegend } from './LayerLegend'
import { TemperaturePresets } from './TemperaturePresets'

const HATCH_SWATCH = {
  backgroundImage: 'repeating-linear-gradient(135deg, var(--meteo-rain-hatch-dark) 0 2px, var(--meteo-rain-hatch-light) 2px 4px, transparent 4px 7px)',
}

/**
 * Temp., the Meteo tab's air temperature on one day: which value is painted (Máx · Media · Mín), the day with
 * the unit and the help beside it, the shared day bar with its weekly band (it says «incluye previsión» for a
 * past day that is still as it was forecast), the legend, and what the layer is doing (loading, error, no
 * data). `layer` is the useTemperatureLayer state; `relief` the elevation raster's { status, retry }: without
 * it nothing is painted, so its failure is the layer's. `value` / `onValue` the value shown; `date` the day
 * asked for (null = the last day with data) and `onDateChange` how the bar changes it. `layerOn`: the layer
 * is switched on, so a missing answer means it is on its way.
 */
export function TemperaturePanel({ layer, relief, value, onValue, date = null, onDateChange, layerOn = false }) {
  const { t, lang } = useApp()
  const status = layerOn ? layer.status : 'idle'
  // While another day loads, the map keeps the previous picture; the day and the tag here are of what is asked now
  const answer = status === 'ready' ? layer.data : null
  const days = layerDays(layerOn ? layer.data : null)
  const shown = TEMPERATURE_VALUES.find(v => v.id === value) ?? TEMPERATURE_VALUES.find(v => v.id === DEFAULT_TEMPERATURE_VALUE)
  const day = answer?.date ?? date ?? days.lastDate
  // Before the answer only a day from today on is known to include forecast
  const forecast = answer ? answer.includes_forecast : day >= days.forecastFrom
  const empty = answer && !answer.date
  const cells = answer?.date ? answer.cells : []
  const gaps = cells.filter(c => c.status === 'no_data').length
  const noRelief = layerOn && relief.status === 'error'
  const failed = status === 'error' || noRelief

  return (
    <div className="px-1 flex flex-col gap-3" role="group" aria-label={t.obsLayerTemperature}>
      <TemperaturePresets value={shown.id} onChange={onValue} />
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-[14px] font-semibold text-cream" data-testid="temperature-title">
          {fill(t[shown.title], { dia: day }, lang)}
        </span>
        <span className="shrink-0 inline-flex items-center gap-0.5 whitespace-nowrap text-[11px] text-cream/80">
          {TEMPERATURE_SCALE.unit}
          <InfoTip label={t.obsMeteoTempInfo} align="right" floating className="-my-1.5">
            <span className="block">{t.obsMeteoTempMapNote}</span>
            <span className="block mt-1.5">{t.obsDayChartTempNote}</span>
          </InfoTip>
        </span>
      </div>
      <div className="flex flex-col gap-3" aria-live="polite">
        {failed ? (
          <ObservatoryNotice
            error={status === 'error' ? layer.error : { kind: 'relief' }}
            onRetry={status === 'error' ? layer.retry : relief.retry}
          />
        ) : (
          <>
            {/* The day and the legend are there before the data (and with Meteo off, dimmed by the panel) */}
            <DayBar weeks={layerOn ? { layer: 'temperature' } : null} forecastNote={forecast ? t.obsMeteoRainIncludesForecast : null} lastDate={days.lastDate} maxDate={days.maxDate} forecastFrom={days.forecastFrom} date={date} onChange={onDateChange} />
            <LayerLegend scale={TEMPERATURE_SCALE} className={`transition-opacity ${layerOn && !answer ? 'opacity-60' : ''}`} />
            {gaps > 0 && (
              <p className="flex items-center justify-end gap-1.5 -mt-1 text-[11px] text-cream/80" data-testid="temperature-legend-gaps">
                <span aria-hidden="true" className="w-[22px] h-[10px] rounded-[3px]" style={HATCH_SWATCH} />
                {t.obsMeteoRainNoDataKey}
              </p>
            )}
            {status === 'loading' && !layer.data && <p className="text-xs text-cream/80" role="status">{t.obsMeteoTempLoading}</p>}
            {(empty || (cells.length > 0 && gaps === cells.length)) && <p className="text-xs text-cream/80">{t.obsMeteoTempNoData}</p>}
          </>
        )}
      </div>
    </div>
  )
}
