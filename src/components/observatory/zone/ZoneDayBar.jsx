import { useRef } from 'react'
import { useApp } from '../../../contexts/AppContext'
import { addDays, todayIso } from '../../../lib/layerDays'
import { fill } from '../../../lib/thermometer'
import { DayBar } from '../DayBar'
import { CURVE_PX, curveOn, scoreCurve } from './curve/ScoreCurve'

// DayBar's height in the zone: buttons' row, «Hoy»'s strip and the track, with its gaps
const BASE_PX = 44 + 4 + 28 + 4 + 36

/**
 * The observed zone's date slider: DayBar from the oldest day that can be chosen to the forecast's reach, with
 * today as «now». `zone` is the zone's date (zoneDate.js) and `limits` its limits; until they are known the
 * slider's place is kept. `series` and `calendar` are the zone's requests, for the score drawn behind it.
 * `onChange(iso | null)`: null = «now».
 */
export function ZoneDayBar({ zone, limits, series, calendar, onChange }) {
  const { t, lang } = useApp()
  const withCurve = curveOn()
  // The last drawing stays while another species' figures arrive
  const last = useRef({ days: null, calendar: null })
  if (series.data?.days) last.current.days = series.data.days
  if (calendar.data?.days) last.current.calendar = calendar.data.days
  const height = BASE_PX + (withCurve ? CURVE_PX : 0)

  if (!limits) {
    return (
      <div data-testid="zone-day-bar" aria-busy="true" style={{ height }}>
        <div aria-hidden="true" className="h-full rounded-xl bg-cream/[0.06] animate-pulse" />
      </div>
    )
  }
  const today = todayIso()
  return (
    <div data-testid="zone-day-bar" style={{ height }}>
      <DayBar
        label={t.obsZoneDay}
        firstDay={limits.floor}
        lastDate={limits.lastDate}
        maxDate={limits.maxDate > today ? limits.maxDate : today}
        forecastFrom={addDays(today, 1)}
        nowDay={today}
        nowNote={fill(t.obsZoneDataFrom, { date: limits.lastDate }, lang)}
        date={zone.hasta}
        onChange={onChange}
        curve={withCurve ? scoreCurve(last.current.days, last.current.calendar, limits.maxDate) : null}
      />
    </div>
  )
}
