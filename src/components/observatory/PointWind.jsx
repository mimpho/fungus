import { useApp } from '../../contexts/AppContext'
import { fill, formatDay } from '../../lib/thermometer'
import { compassPoint } from '../../lib/windLayer'
import { InfoTip } from './InfoTip'

/** Where the wind comes from: a small arrow pointing where it goes, and the compass point in words. */
function Direction({ degrees }) {
  const { t, lang } = useApp()
  if (degrees == null) return <span className="text-[13px] text-cream/80">{t.obsPointWindVariable}</span>
  const point = t.obsWindPoints.split(',')[compassPoint(degrees)]
  return (
    <span className="flex items-center gap-1 text-[13px] text-cream">
      <svg aria-hidden="true" width="14" height="14" viewBox="-7 -7 14 14" style={{ transform: `rotate(${degrees + 180}deg)` }}>
        <path d="M0 5.5V-5.5M-3.5 -2L0 -5.5L3.5 -2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {fill(t.obsPointWindFrom, { dir: point }, lang)}
    </span>
  )
}

/**
 * The point card's headline with Viento on, read from the map's own computation: large, «≈» and the value
 * the map paints; beside it the other one with its name, and where the wind comes from. Under them the
 * day, whether it is forecast and whether the figures are estimated; before the first day with figures,
 * since when they are stored. `value`: { status: 'loading' | 'error' } (the map and the panel say what
 * failed) or { status: 'ready', shown: 'mean' | 'gust', values: { mean, gust, dir } | null, estimated,
 * date | null, forecast: 'day' | 'part' | null, since | null }. Every state has the same height.
 */
export function PointWind({ value }) {
  const { t, lang } = useApp()
  const ready = value.status === 'ready'
  const figures = ready ? value.values : null
  const gust = ready && value.shown === 'gust'
  const names = {
    mean: { short: t.obsPointWindMean, full: t.obsPointWindMeanFull },
    gust: { short: t.obsPointWindGust, full: t.obsPointWindGustFull },
  }
  const [main, other] = gust ? ['gust', 'mean'] : ['mean', 'gust']
  return (
    <div data-testid="point-wind-value">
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
                <span className="sr-only">{names[main].full}: </span>≈ {Math.round(figures[main])}
                <span className="ml-1 font-sans text-[13px] font-medium">km/h</span>
              </p>
              <div className="flex min-w-0 flex-col justify-center text-xs leading-[18px] text-cream/80">
                <p className="flex items-center gap-2.5 whitespace-nowrap">
                  <span>
                    <span aria-hidden="true">{names[other].short} </span>
                    <span className="sr-only">{names[other].full}: </span>
                    <span className="font-semibold text-cream tabular-nums">{Math.round(figures[other])}</span>
                  </span>
                  <Direction degrees={figures.dir} />
                </p>
                {ready && value.date && (
                  <p className="whitespace-nowrap">
                    {names[main].short} · {formatDay(value.date, lang)}
                    {value.forecast && <span className="ml-1.5 inline-block rounded-full bg-coffee-light/20 px-2 text-[11px] font-semibold leading-4 text-cream">{value.forecast === 'day' ? t.obsLayForecast : t.obsMeteoRainIncludesForecast}</span>}
                  </p>
                )}
              </div>
              {value.estimated && <InfoTip label={t.obsPointLayerInfo} block>{t.obsPointRainEstimated}</InfoTip>}
            </>
          )}
          {ready && !figures && (
            <div>
              <p className="text-sm text-cream/80">{t.obsPointWindNone}</p>
              {value.since && <p className="text-xs text-cream/80">{fill(t.obsPointWindSince, { dia: value.since }, lang)}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
