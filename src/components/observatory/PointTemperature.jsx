import { useApp } from '../../contexts/AppContext'
import { formatDay } from '../../lib/thermometer'
import { InfoTip } from './InfoTip'

// Whole degrees, with the minus sign and never «-0»
const degrees = celsius => {
  const n = Math.round(celsius)
  return `${n < 0 ? '−' : ''}${Math.abs(n)}°`
}

/** One end of the day: its short name on screen, its full one for screen readers. */
function End({ short, long, value }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span aria-hidden="true" className="text-xs text-cream/80">{short}</span>
      <span className="sr-only">{long}: </span>
      <span className="text-[15px] font-semibold text-cream tabular-nums">{degrees(value)}</span>
    </span>
  )
}

/**
 * The point card's headline with Temp. on: the day's three temperatures at the spot, whichever the map
 * paints, read from the map's own computation: minimum and maximum on two lines, and beside them the
 * average, large and unlabelled, as tall as both («≈»). Under them the day, whether the figures are
 * estimated and whether the day is forecast («previsión»; «incluye previsión» for a past day still as it
 * was forecast). `value`: { status: 'loading' | 'error' } (the map and the
 * panel say what failed) or { status: 'ready', values: { tmin, tavg, tmax } | null (no data), estimated,
 * date | null, forecast: 'day' | 'part' | null }. Every state has the same height, so the card does not move.
 */
export function PointTemperature({ value }) {
  const { t, lang } = useApp()
  const ready = value.status === 'ready'
  const figures = ready ? value.values : null
  return (
    <div data-testid="point-temperature-value">
      {value.status === 'loading' ? (
        <p role="status" aria-label={t.obsPointCalculating} className="h-10 flex items-center gap-1.5 text-cream/50">
          {[0, 1, 2].map(i => (
            <span key={i} aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-current animate-pulse" style={{ animationDelay: `${i * 200}ms` }} />
          ))}
        </p>
      ) : (
        <div className="h-10 flex items-center gap-3">
          {figures && (
            <>
              <p className="font-display font-bold text-[32px] leading-10 text-cream whitespace-nowrap">
                <span className="sr-only">{t.obsChAvg}: </span>≈ {degrees(figures.tavg)}
              </p>
              <div className="flex min-w-0 flex-col justify-center text-xs leading-[18px] text-cream/80">
                <p className="flex items-baseline gap-2.5 whitespace-nowrap">
                  <End short={t.obsPointTempMin} long={t.obsChMin} value={figures.tmin} />
                  <End short={t.obsPointTempMax} long={t.obsChMax} value={figures.tmax} />
                </p>
                {ready && value.date && (
                  <p>
                    {formatDay(value.date, lang)}
                    {value.forecast && <span className="ml-1.5 inline-block rounded-full bg-coffee-light/20 px-2 text-[11px] font-semibold leading-4 text-cream">{value.forecast === 'day' ? t.obsLayForecast : t.obsMeteoRainIncludesForecast}</span>}
                  </p>
                )}
              </div>
              {value.estimated && <InfoTip label={t.obsPointLayerInfo} block>{t.obsPointRainEstimated}</InfoTip>}
            </>
          )}
          {ready && !figures && <p className="text-sm text-cream/80">{t.obsPointTempNone}</p>}
        </div>
      )}
    </div>
  )
}
