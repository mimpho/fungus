import { useId, useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useApp } from '../../contexts/AppContext'
import { getScoreBand } from '../../lib/scoreBands'
import { buildThermometer, datedStrings, fill } from '../../lib/thermometer'
import { InfoTip } from './InfoTip'
import { SCROLL_THIN } from './scrollStyles'

// Same five bands and proportions as the score scale everywhere else (30/25/15/15/15)
const SEGMENTS = [
  { key: 'low', width: '30fr', tKey: 'obsBandLow' },
  { key: 'mid', width: '25fr', tKey: 'obsBandMid' },
  { key: 'ok', width: '15fr', tKey: 'obsBandOk' },
  { key: 'good', width: '15fr', tKey: 'obsBandGood' },
  { key: 'high', width: '15fr', tKey: 'obsBandHigh' },
]
const TEMPLATE = SEGMENTS.map(s => s.width).join(' ')

/** The loading state keeps the card's shape so the page does not jump when the answer arrives. */
export function ThermometerSkeleton() {
  const { t } = useApp()
  return (
    <div className="glass obs-card rounded-2xl p-5 space-y-4" aria-busy="true">
      <p className="text-sm text-cream/60 animate-pulse">{t.obsThLoading}</p>
      <div className="h-14 w-2/3 rounded-xl bg-white/10 animate-pulse" />
      <div className="h-5 w-full rounded-full bg-white/10 animate-pulse" />
      <div className="flex gap-3 overflow-hidden sm:grid sm:grid-cols-3">
        {[0, 1, 2].map(i => <div key={i} className="w-[172px] shrink-0 sm:w-auto sm:shrink h-20 rounded-xl bg-white/10 animate-pulse" />)}
      </div>
    </div>
  )
}

/**
 * Thermometer of the observed point: the score with its band and a sentence that says why,
 * the facts behind it, the rains still on their way, what weighs for and against, and a foldable «Desglose de puntuación» with each factor and the formula. `snap` is the /point/snapshot answer.
 * `dated`: the zone is on a past or a future day, so no text says «now». A day after the last one with data
 * says that its figures come from the forecast.
 */
export function Thermometer({ snap, note = null, dated = false }) {
  const { t: strings, lang } = useApp()
  const t = useMemo(() => (dated ? datedStrings(strings) : strings), [dated, strings])
  const forecast = snap.basis === 'forecast' && snap.date > snap.last_data_date
  const [open, setOpen] = useState(false)
  const headingId = useId()
  const detailId = useId()
  const vm = useMemo(() => buildThermometer(snap, t, lang), [snap, t, lang])
  const against = vm.conditions.filter(c => c.sign === '-')
  const forOnes = vm.conditions.filter(c => c.sign === '+')

  return (
    <article aria-labelledby={headingId} className="glass obs-card rounded-2xl p-5 space-y-5 min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id={headingId} className="font-display text-2xl text-cream">{t.obsThTitle}</h3>
        {vm.day && (forecast
          ? <p data-testid="thermo-forecast" className="rounded-full bg-[color-mix(in_srgb,var(--color-coffee-light)_20%,transparent)] px-2.5 py-0.5 text-xs font-semibold text-cream">{fill(t.obsThForecastDate, { fecha: vm.day }, lang)}</p>
          : <p className="text-xs text-cream/50">{fill(t.obsThDataDate, { fecha: vm.day }, lang)}</p>)}
      </div>

      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <div className="flex items-end gap-2">
          <span data-testid="thermo-score" className={`font-display text-6xl font-bold leading-[0.8] ${vm.band.text}`}>{vm.score}</span>
          <span>
            <span data-testid="thermo-band" className="block font-display text-2xl font-bold leading-[0.75] text-cream">{vm.bandLabel}</span>
            <span className="flex items-center gap-1 text-xs text-cream/50 mt-1">
              {t.obsThOutOf}
              {note && <InfoTip label={t.obsThNoteLabel}>{note}</InfoTip>}
            </span>
          </span>
        </div>

        <div className="flex-1 min-w-[16rem] space-y-2" aria-hidden="true">
          <div className="relative grid gap-[3px] h-2.5" style={{ gridTemplateColumns: TEMPLATE }}>
            {SEGMENTS.map((s, i) => (
              <div
                key={s.key}
                className={`score-bar-${s.key} opacity-60 ${i === 0 ? 'rounded-l-full' : ''} ${i === SEGMENTS.length - 1 ? 'rounded-r-full' : ''}`}
              />
            ))}
            <div
              className="absolute -top-[5px] w-1 h-5 -ml-0.5 rounded bg-cream ring-2 ring-black/40"
              style={{ left: `${Math.min(100, Math.max(0, vm.score))}%` }}
            />
          </div>
          <div className="grid gap-[3px] text-[11px] text-cream/50" style={{ gridTemplateColumns: TEMPLATE }}>
            {SEGMENTS.map(s => (
              <span key={s.key} className={s.key === vm.band.key ? `${vm.band.text} font-semibold` : ''}>{t[s.tKey]}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <p data-testid="thermo-phrase" className="text-lg leading-snug text-cream max-w-[62ch]">{vm.phrase}</p>
        {vm.explanation && <p className="text-sm text-cream/70 max-w-[62ch]">{vm.explanation}</p>}
      </div>

      {vm.tiles.length > 0 && (
        // On a phone the tiles (state, soil water, temperature) are a row that slides sideways, bleeding to the card's edges; from sm up, the grid
        <div className={`flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-px-5 -mx-5 px-5 pb-1.5 ${SCROLL_THIN} sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:overflow-visible sm:snap-none sm:grid-cols-[repeat(auto-fit,minmax(10.5rem,1fr))]`}>
          {vm.tiles.map(tile => (
            <div key={tile.key} className="w-[172px] shrink-0 snap-start sm:w-auto sm:shrink sm:snap-align-none rounded-xl bg-cream/[0.05] p-2.5 sm:p-3">
              <div className="flex items-center gap-2.5">
                {tile.icon && <img src={`/assets/images/icons/${tile.icon}.png`} alt="" height="40" width="40" className="shrink-0 w-[32px] h-[32px] sm:w-[40px] sm:h-[40px]" aria-hidden="true" />}
                <div className="min-w-0">
                  <p className="text-[12px] sm:text-xs text-cream/60">{tile.label}</p>
                  <p className="font-display text-[22px] sm:text-[24px] font-bold leading-tight text-cream">{tile.value}</p>
                </div>
              </div>
              {tile.sub && <p className="text-[12px] sm:text-xs text-cream/60">{tile.sub}</p>}
            </div>
          ))}
        </div>
      )}

      {vm.pending && (
        <section className="rounded-xl glass-warm p-4 space-y-2" aria-label={t.obsThPendingTitle}>
          <p className="text-sm font-semibold text-cream">{t.obsThPendingTitle}</p>
          <ul className="space-y-1.5">
            {vm.pending.items.map(item => (
              <li key={item.key} className="grid grid-cols-[10px_minmax(0,1fr)] gap-x-2.5 text-sm text-cream/90">
                <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-sky-400 mt-1.5" />
                <span>
                  <b className="font-semibold">{item.when}</b> <span className="text-cream/60">· {item.mm}</span> → {item.effect}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-cream/60">{vm.pending.note}</p>
        </section>
      )}

      {vm.conditions.length > 0 && (
        <section className="space-y-2" aria-label={t.obsThCondTitle}>
          <h4 className="text-sm font-semibold text-cream">{t.obsThCondTitle}</h4>
          <ul className="space-y-2">
            {[...against, ...forOnes].map(c => (
              <li key={c.code} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2.5 text-sm">
                <span
                  aria-hidden="true"
                  className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-white ${c.sign === '+' ? 'score-bar-good' : 'score-bar-low'}`}
                >
                  {c.sign === '+' ? '+' : '−'}
                </span>
                <span className="text-cream/90">
                  <span className="sr-only">{c.sign === '+' ? t.obsThCondPlus : t.obsThCondMinus}: </span>
                  {c.text}
                  {c.hint && <span className="block text-xs text-cream/55">{c.hint}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* The breakdown unfolds under the card's body, like the chart's «Detonantes y frenos» */}
      <div className="border-t border-cream/10 pt-3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={detailId}
          onClick={() => setOpen(o => !o)}
          data-testid="thermo-why-toggle"
          className="w-full flex items-center justify-between gap-3 min-h-[44px] -my-1 text-left rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-cream/50"
        >
          <span className="min-w-0">
            <span className="block font-display text-xl leading-tight text-cream">{t.obsThWhyBtn}</span>
            <span className="block text-xs text-cream/70">{t.obsThWhySub}</span>
          </span>
          <ChevronDown size={20} aria-hidden="true" className={`shrink-0 text-cream/80 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>

        {open && (
          <div id={detailId} className="mt-2 space-y-1">
            {vm.factors.map(f => {
              const band = getScoreBand(f.score)
              return (
                <div key={f.key} className="grid grid-cols-[minmax(0,1fr)_4rem] sm:grid-cols-[minmax(8rem,12rem)_4rem_minmax(5rem,1fr)] items-center gap-x-4 gap-y-1 py-2">
                  <span className="text-sm font-medium text-cream">
                    {f.name} <span className="text-xs font-normal text-cream/50">{f.weight}</span>
                  </span>
                  <span className="text-right leading-tight">
                    <span className={`block font-display text-2xl font-bold ${band.text}`}>{f.display ?? f.score}</span>
                    {f.points != null && (
                      <span data-testid={`thermo-points-${f.key}`} title={t.obsThPointsTitle} className="block text-[11px] text-cream/50 tabular-nums">
                        {f.points > 0 ? '+' : f.points < 0 ? '−' : ''}{Math.abs(f.points)} {t.obsThPointsUnit}
                      </span>
                    )}
                  </span>
                  <div className="col-span-2 sm:col-span-1 sm:row-start-1 sm:col-start-3 h-1.5 rounded-full bg-white/10 overflow-hidden" aria-hidden="true">
                    <div className={`h-full rounded-full ${band.bar}`} style={{ width: `${Math.min(100, Math.max(0, f.score))}%` }} />
                  </div>
                  <span className="col-span-2 sm:col-span-3 text-xs text-cream/60">{f.why}</span>
                </div>
              )
            })}
            <p data-testid="thermo-formula" className="text-xs text-cream/50 pt-2">{vm.formula}</p>
          </div>
        )}
      </div>
    </article>
  )
}
