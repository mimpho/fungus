import { useMediaQuery } from '../../../hooks/useMediaQuery'
import { useIsLowLandscape } from '../../../hooks/useIsPhone'
import { useApp } from '../../../contexts/AppContext'
import { fill, formatDay } from '../../../lib/thermometer'
import { SpeciesPanel } from '../SpeciesPanel'
import { ZoneDayBar } from './ZoneDayBar'
import { FiltersSheet } from './FiltersSheet'
import { FiltersPanel } from './FiltersPanel'
import { ZoneFilterHeader } from './ZoneFilterHeader'

/** 'column' from 1024px up; under that, 'panel' on a short landscape screen and 'sheet' everywhere else. */
export function useFiltersLayout() {
  const wide = useMediaQuery('(min-width: 1024px)')
  const low = useIsLowLandscape()
  return wide ? 'column' : low ? 'panel' : 'sheet'
}

/** The date as the filters' head says it; null while the limits are unknown. */
function dateText(zone, limits, t, lang) {
  if (!limits) return null
  if (zone.mode === 'now') return t.obsLayToday
  return zone.mode === 'future' ? fill(t.obsZoneBarForecast, { date: zone.date }, lang) : formatDay(zone.date, lang)
}

/**
 * What the date's pill says when it is not the full text: beside the species' pill a future day is only its day,
 * so that the species' name keeps its room (the slider and the thermometer say that it is a forecast).
 */
function pillText(zone, limits, speciesId, lang) {
  return limits && speciesId && zone.mode === 'future' ? formatDay(zone.date, lang) : null
}

/**
 * The zone's two filters, the date and the species, always in sight: the right column (under the corner's card,
 * sticking under what shows of the layer's header), a bottom sheet or a side panel (see `useFiltersLayout`).
 * `slider`: ZoneDayBar's props. `species`: SpeciesPanel's. `current`: { speciesId, photo, name }.
 */
export function ZoneFilters({ layout, current, slider, species }) {
  const { t, lang } = useApp()
  // The head's pills take their filter off: the species, or the date back to «now» (the chart keeps its days)
  const head = {
    summary: { ...current, dateText: dateText(slider.zone, slider.limits, t, lang), pillText: pillText(slider.zone, slider.limits, current.speciesId, lang), dateActive: slider.zone.mode !== 'now' },
    onClearSpecies: () => species.onSelect(null),
    onClearDate: () => slider.onChange(null),
  }

  if (layout === 'column') {
    return (
      // One gap below the header, and it follows it as it leaves and comes back. As tall as the screen shows: the
      // slider stays and the list takes the rest; where that leaves the list too little, the column scrolls inside
      <div
        data-testid="zone-filters-column"
        className="sticky top-[var(--col-top)] h-[var(--col-h)] min-h-[16rem] overflow-y-auto transition-[top,height] duration-[250ms] [scrollbar-width:thin]"
        style={{
          '--col-top': 'calc(var(--strip-h) + var(--zone-head-shown, var(--header-h, 5.5rem)) + 1rem)',
          '--col-h': 'calc(100dvh - var(--col-top) - 1rem)',
        }}
      >
        {/* One card for both filters, with a thin line between its parts: the head, the date and the species */}
        <div className="bg-[var(--surface-filters)] backdrop-blur-[16px] obs-card rounded-2xl h-full min-h-[600px] flex flex-col">
          <div className="shrink-0 px-3 py-3 border-b border-cream/10">
            <ZoneFilterHeader {...head} />
          </div>
          <div className="shrink-0 px-3 py-2 border-b border-cream/10">
            <ZoneDayBar {...slider} />
          </div>
          <div className="flex-1 min-h-0 pt-3">
            <SpeciesPanel {...species} />
          </div>
        </div>
      </div>
    )
  }

  const list = <SpeciesPanel {...species} flow />
  return layout === 'panel'
    ? <FiltersPanel head={head} list={list} slider={<ZoneDayBar {...slider} />} />
    : <FiltersSheet head={head} list={list} slider={<ZoneDayBar {...slider} />} />
}
