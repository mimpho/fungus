import { useApp } from '../../contexts/AppContext'
import { fill } from '../../lib/thermometer'
import { InfoTip } from './InfoTip'

/**
 * The point card's headline with Lluvia on, in one row like the conditions figure: the accumulated mm at the spot («≈ N mm», the
 * blend that gives the map's colour), beside it the window's dates and length with the «incluye previsión» tag under them, and, when
 * the figure is estimated, an (i) that says so. `value`: { status: 'loading' | 'error' } (the map and the panel
 * say what failed) or { status: 'ready', mm (null = no data), estimated, window: { from, to, days } | null,
 * forecast }. Every state has the same height, so the card does not move.
 */
export function PointRain({ value }) {
  const { t, lang } = useApp()
  const ready = value.status === 'ready'
  const span = ready ? value.window : null
  return (
    <div data-testid="point-rain-value">
      {value.status === 'loading' ? (
        <p role="status" aria-label={t.obsPointCalculating} className="h-10 flex items-center gap-1.5 text-cream/50">
          {[0, 1, 2].map(i => (
            <span key={i} aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-current animate-pulse" style={{ animationDelay: `${i * 200}ms` }} />
          ))}
        </p>
      ) : (
        <div className="h-10 flex items-center gap-3">
          {ready && (value.mm === null
            ? <p className="text-sm text-cream/80">{t.obsPointRainNone}</p>
            : (
              <>
                <p className="font-display font-bold text-[32px] leading-10 text-cream whitespace-nowrap">
                  {value.mm < 1 ? '< 1' : `≈ ${Math.round(value.mm)}`}<span className="ml-1 text-lg">mm</span>
                </p>
                <p className="flex min-w-0 flex-col justify-center text-xs leading-[18px] text-cream/80">
                  {span && <span>{span.days === 1
                    ? fill(t.obsPointRainOneDay, { hasta: span.to }, lang)
                    : fill(t.obsPointRainWindow, { desde: span.from, hasta: span.to, n: span.days }, lang)}</span>}
                  {span && value.forecast && <span><span className="inline-block rounded-full bg-coffee-light/20 px-2 text-[11px] font-semibold leading-4 text-cream">{t.obsMeteoRainIncludesForecast}</span></span>}
                </p>
                {value.estimated && <InfoTip label={t.obsPointLayerInfo} block>{t.obsPointRainEstimated}</InfoTip>}
              </>
            ))}
        </div>
      )}
    </div>
  )
}
