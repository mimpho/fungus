// =====================================================
// EXPERIMENT (T2 of `epic/observatory-zone-time`, asked by Marcos): the point's score, simplified, behind the
// zone's date slider. Switch: localStorage 'fungus-zone-curve' = 'off' hides it. To remove it, see the recipe
// in memory/observatory-zone-time-plan.md, «As built — T2».
//
// The past is the point's series, one figure per week counted back from yesterday (as the map's bar does
// with all of Catalonia); the days from today on are the calendar's forecast ones, one figure each. No
// request of its own: the zone has both answers already.
// =====================================================
import { addDays, daysBetween } from '../../../../lib/layerDays'
import { DayArea } from '../../DayArea'

export const CURVE_PX = 40

export function curveOn() {
  try { return window.localStorage.getItem('fungus-zone-curve') !== 'off' } catch (_e) { return true }
}

/** The figures in DayArea's shape, from `first` to `end` (the slider's axis). */
export function curveWeeks(seriesDays, calendarDays, { first, today, end }) {
  const scores = new Map((seriesDays ?? []).map(d => [d.date, d.v2?.score]))
  const weeks = []
  for (let to = addDays(today, -1); to >= first; to = addDays(to, -7)) {
    const from = addDays(to, -6) < first ? first : addDays(to, -6)
    const values = []
    for (let i = 0; i <= daysBetween(from, to); i++) {
      const score = scores.get(addDays(from, i))
      if (score != null) values.push(score)
    }
    const value = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
    weeks.unshift({ from, to, real: { days: values.length, value } })
  }
  for (const d of calendarDays ?? []) {
    if (d.basis === 'forecast' && d.date >= today && d.date <= end && Number.isFinite(d.score)) {
      weeks.push({ from: d.date, to: d.date, forecast: { days: 1, value: d.score } })
    }
  }
  return weeks
}

/** DayBar's `curve`: `end` is the last day the forecast reaches. */
export function scoreCurve(seriesDays, calendarDays, end) {
  return {
    height: CURVE_PX,
    draw: axis => (
      <DayArea
        {...axis}
        layer="conditions"
        weeks={curveWeeks(seriesDays, calendarDays, { first: axis.first, today: axis.today, end })}
      />
    ),
  }
}
