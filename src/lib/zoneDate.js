// =====================================================
// The observed zone's date (pure, no React): the one place that reads the PRD's «Date rules»
// (memory/observatory-zone-time-prd.md).
//
// The date is the URL's `hasta`. Without it the zone is on «now»: the figures are those of the last day with
// data. Today is not a day of its own: it is the position that means «now». A day up to `lastDate` is a past
// one (yesterday included); a day after today is a future one, scored from the forecast.
//
// `limits` = { floor, lastDate, maxDate }: the oldest day that can be chosen, the last one with data and the
// last one the forecast reaches (= lastDate without a recent one). Days are UTC dates, as in the back end.
// =====================================================
import { addDays } from './layerDays'

/** Days of the series before the oldest one that can be chosen: the weather card needs them. */
export const FLOOR_OFFSET = 15

/**
 * The limits from the first day of the series and a snapshot answer, or null while either is missing.
 * A server without `max_date` gives no future days.
 */
export function zoneLimits({ firstDay, lastDate, maxDate }) {
  if (!firstDay || !lastDate) return null
  const floor = addDays(firstDay, FLOOR_OFFSET)
  return {
    floor: floor < lastDate ? floor : lastDate,
    lastDate,
    maxDate: maxDate && maxDate > lastDate ? maxDate : lastDate,
  }
}

const NOW = limits => ({ mode: 'now', date: limits?.lastDate ?? null, hasta: null })

/**
 * { mode: 'now' | 'past' | 'future', date, hasta }: `date` is the day the zone is on (on «now», the last one
 * with data) and `hasta` what the URL must say. Without limits nothing is corrected.
 */
export function zoneDate(hasta, limits, today) {
  if (!hasta || hasta === today) return NOW(limits)
  if (!limits) return { mode: hasta > today ? 'future' : 'past', date: hasta, hasta }
  const { floor, lastDate, maxDate } = limits
  let day = hasta
  if (day < floor) day = floor
  else if (day > lastDate) {
    if (maxDate > lastDate) {
      if (day > maxDate) day = maxDate
    } else {
      // No forecast: the slider ends at «Hoy», so a day beyond it is «now». The days between a cell that has
      // not been refreshed and today cannot be chosen
      if (day > today) return NOW(limits)
      day = lastDate
    }
  }
  if (day === today) return NOW(limits)
  return { mode: day > lastDate ? 'future' : 'past', date: day, hasta: day }
}

/**
 * Whether tapping a day (a weather card, the chart) can make it the zone's date: from the oldest day that can be chosen to the
 * last one with data, today (it means «now») and the days the forecast reaches. `limits` are
 * zoneLimits()'s; without them nothing can be picked.
 */
export function isSelectable(iso, limits, today) {
  if (!limits) return false
  if (iso === today) return true
  if (iso > today) return iso <= limits.maxDate
  return iso >= limits.floor && iso <= limits.lastDate
}

/**
 * What «Observar» writes in `hasta` for the day the map shows (`day` null = the map's default): nothing for the
 * last day with data and for today, which open the zone on «now»; any other day as it is (the zone clamps it).
 */
export function handOffDay(day, { lastDate, today }) {
  return !day || day === lastDate || day === today ? null : day
}
