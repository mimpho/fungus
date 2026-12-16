import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../../contexts/AppContext'
import { useSpecies } from '../../hooks/useSpecies'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { buildRows, seasonSummary, speciesName } from '../../lib/speciesList'
import { useSpeciesRows } from '../../hooks/useSpeciesRows'
import { fill } from '../../lib/thermometer'
import { usePointData } from '../../hooks/usePointData'
import { fetchPointCalendar, fetchPointForecast, fetchPointForest, fetchPointSeries, fetchPointSnapshot, fetchPointSpecies, fetchSavedPointSpecies } from '../../services/observatoryService'
import { MAX_API_DAYS, speciesRange } from '../../lib/chartData'
import { zoneDate, zoneLimits } from '../../lib/zoneDate'
import { todayIso } from '../../lib/layerDays'
import { ENSEMBLE } from '../../lib/speciesList'
import { formatCoords } from '../../lib/observatoryView'
import { ObservatoryNotice } from './ObservatoryNotice'
import { PointFacts, PointFactsSkeleton } from './PointFacts'
import { CornerCard } from './CornerCard'
import { Thermometer, ThermometerSkeleton } from './Thermometer'
import { ZoneHeaderScore } from './zone/ZoneHeaderScore'
import { ChartSection } from './ChartSection'
import { CalendarSection } from './CalendarSection'
import { ForecastSection } from './ForecastSection'
import { ZoneFilters, useFiltersLayout } from './zone/ZoneFilters'

const MACRO_KEY = {
  conifera: 'obsMacroConifera',
  esclerofilo: 'obsMacroEsclerofilo',
  caducifolio: 'obsMacroCaducifolio',
  bosque_otro: 'obsMacroOtro',
}

/**
 * The observed point: who it is (toponym, comarca, altitude, forest) and its thermometer.
 * The climate does not depend on the forest, so the thermometer is always shown; no forest only
 * says that the species will not be listed. The place name is context: if it fails, coordinates
 * stand in and nothing is reported. Only the thermometer failing is an error to show.
 */
export function ObservedZone({ point, saved, until = null, days, onWindow, speciesId = null, onSpeciesChange, onOpenList, headerSlot = null }) {
  const { t, lang } = useApp()
  // The species is the page's (the map's active one, `seta` in the URL): the zone reads and writes the same one, so a change here stays when the zone closes
  const setSpeciesId = onSpeciesChange
  const { species: catalog } = useSpecies()
  const pickerRows = useSpeciesRows()
  // The zone's date (`until`, the URL's `hasta`): the thermometer and the species list are its (zoneDate.js).
  // The limits come from the series and the snapshot; until both answer, the date is sent as it is (the server
  // cuts it to its reach) and the URL is left alone
  const today = todayIso()
  const [limits, setLimits] = useState(null)
  const zone = zoneDate(until, limits, today)
  // Held back a moment so that stepping with the keyboard does not ask for every day
  const date = useDebouncedValue(zone.hasta, 250)
  const savedId = saved.find(point)?.id ?? null
  // A saved point asks through its own endpoint: its forest types win over the land cover
  const speciesFetcher = useMemo(
    () => (savedId ? (_lat, _lon, opts) => fetchSavedPointSpecies(savedId, opts) : fetchPointSpecies),
    [savedId],
  )
  const speciesList = usePointData(speciesFetcher, point, { date }, { keepPrevious: true })
  const byId = useMemo(() => new Map((catalog ?? []).map(s => [s.id, s])), [catalog])
  // Without a chosen species the thermometer, the chart and the calendar are those of the excellent
  // edibles together: the mean of the ones that grow at this point (altitude, forest and soil
  // judged for each) and are in season on the date, the same number the map paints before a
  // species is chosen. The server calls it `species=excellent`.
  const activeId = speciesId ?? ENSEMBLE
  const activeName = speciesId ? speciesName(speciesId, null, byId) : t.obsThEnsembleName
  // The active species' sheet: its identity (photo, names, edibility). The score is not in it: the thermometer says it.
  const sheetRow = useMemo(() => (speciesId ? pickerRows.find(r => r.id === speciesId) ?? null : null), [speciesId, pickerRows])
  // The line under the sheet's title when no species is chosen: what is in season at this point and how good the conditions are (nothing while the list loads)
  const listRows = useMemo(() => buildRows(speciesList.data, byId, t, lang), [speciesList.data, byId, t, lang])
  // The summary speaks of the day the list shown is of, which may still be the previous one while a new one arrives
  const listDay = zone.mode === 'now' ? null : speciesList.data?.date ?? zone.date
  const listForecast = speciesList.data?.basis === 'forecast' && speciesList.data.date > speciesList.data.last_data_date
  const sheetSummary = useMemo(() => seasonSummary(listRows, listDay, t, lang, listForecast), [listRows, listDay, listForecast, t, lang])
  const chosenRange = useMemo(
    () => speciesRange(speciesList.data?.species?.find(s => s.id === activeId)),
    [speciesList.data, activeId],
  )
  const snap = usePointData(fetchPointSnapshot, point, { species: activeId, date }, { keepPrevious: true })
  // One request per species brings the whole series: the chart's window over it asks for nothing. Its climate is
  // also the weather card's past days
  const series = usePointData(fetchPointSeries, point, { days: MAX_API_DAYS, species: activeId }, { keepPrevious: true })
  // The weather does not depend on the species: the last days seen stay while another one's series arrives, or if it fails
  const [climate, setClimate] = useState(null)
  const seriesDays = series.data?.days ?? null
  useEffect(() => { if (seriesDays) setClimate(seriesDays) }, [seriesDays])
  // The first day of the series and the reach of the forecast do not depend on the species or the date: the last
  // ones seen stay while a new answer arrives, or if it fails
  const [firstDay, setFirstDay] = useState(null)
  const seriesFirst = series.data?.days?.[0]?.date ?? null
  useEffect(() => { if (seriesFirst) setFirstDay(seriesFirst) }, [seriesFirst])
  const lastDataDay = snap.data?.last_data_date ?? null
  const reachDay = snap.data?.max_date ?? null
  useEffect(() => {
    const next = zoneLimits({ firstDay, lastDate: lastDataDay, maxDate: reachDay })
    if (next) setLimits(next)
  }, [firstDay, lastDataDay, reachDay])
  // With the limits known, a date outside them is brought inside, in the URL too (history replaced)
  useEffect(() => {
    if (limits && zone.hasta !== until) onWindow(zone.hasta, days)
  }, [limits, until]) // eslint-disable-line react-hooks/exhaustive-deps
  const forest = usePointData(fetchPointForest, point)
  // The cell's stored forecast: the weather card's days from today on, and the chart's on its weather tabs
  const forecast = usePointData(fetchPointForecast, point)
  // The calendar is asked once: its days ahead are also the end of the score chart
  const calendar = usePointData(fetchPointCalendar, point, { species: activeId })

  const d = forest.data
  const habitat = d?.habitat ?? speciesList.data?.habitat ?? null
  const title = d?.toponym?.label ?? formatCoords(point)
  const elevation = snap.data?.point?.elevation_m ?? d?.point?.elevation_m
  const hasForest = d?.forest ?? snap.data?.forest ?? null
  // What the thermometer is made of when no species is chosen: a tooltip next to the score. With
  // no forest the note about the forest already says why there are no species.
  const ens = snap.data?.ensemble
  const thermoNote = speciesId || snap.data == null || (ens?.climate_only && hasForest === false) ? null
    : ens?.count === 1 ? t.obsThAutoOne
    : ens?.count ? fill(t.obsThAuto, { n: ens.count }, lang)
    : ens?.climate_only ? t.obsThAutoClimate : t.obsThAutoNone
  // The 2024 land cover (ICGC) only says forest or not. The kind of forest is the CREAF's (habitat
  // block below): finer, and the one every score uses. The ICGC's broad type is only a stand-in
  // where the server has no CREAF raster.
  const hasCreaf = Object.values(habitat?.forest ?? {}).some(share => share >= 0.05)
  const macro = hasForest && d?.macrotype && !hasCreaf ? `${t[MACRO_KEY[d.macrotype]]} (ICGC 2024)` : null
  const layout = useFiltersLayout()
  const [thermoNode, setThermoNode] = useState(null) // the thermometer's card, for the header's score
  // One column (under lg): the corner's card goes first, on top of everything
  const single = layout !== 'column'
  const filtersEl = (
    <ZoneFilters
      layout={layout}
      current={{ speciesId, photo: byId.get(speciesId)?.photo?.url ?? null, name: speciesId ? activeName : t.obsZoneAllSpecies }}
      slider={{ zone, limits, series, calendar, onChange: day => onWindow(day, days) }}
      species={{ state: speciesList, selected: speciesId, onSelect: setSpeciesId, summary: sheetSummary }}
    />
  )
  // What the point is: one column (under lg) it opens the zone; from lg up it is the top of the left column
  const factsEl = (
    <>
      {forest.data == null && forest.status === 'loading'
        ? <PointFactsSkeleton />
        : <PointFacts point={point} toponym={d?.toponym} elevation={elevation} habitat={habitat} macro={macro} />}
      {hasForest === false && (
        <p role="note" className="rounded-xl glass-warm px-4 py-3 text-sm text-cream/90">{t.obsForestNo}</p>
      )}
    </>
  )

  const cornerEl = (
    <CornerCard point={point} saved={saved} onOpenList={onOpenList} suggestedName={d?.toponym?.name ?? d?.toponym?.label} toponym={d?.toponym} forest={habitat?.forest} forestLoading={forest.data == null && forest.status === 'loading'} />
  )

  return (
    <section aria-label={t.obsObservedTitle} className="space-y-4">
      {/* The label and the title go in the header of the layer (`headerSlot`, as tall as the site's header) */}
      {headerSlot && createPortal(
        <div className="min-w-0 flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-[1.4px] font-medium text-coffee-light">{t.obsObservedTitle}</p>
            <h2 data-testid="zone-title" title={title} className="font-display font-bold text-[clamp(22px,2.8vw,30px)] leading-tight tracking-[0.3px] text-cream truncate">{title}</h2>
          </div>
          {/* From lg up the header stays put, and keeps the score in sight once the thermometer is gone */}
          {!single && <ZoneHeaderScore node={thermoNode} snap={snap.data} stale={snap.stale} />}
        </div>,
        headerSlot,
      )}

      {single && cornerEl}
      {single && factsEl}

      {/* Two columns from lg up. On the left the whole zone: the facts, the thermometer, the chart, the forecast and the calendar. On the right the
          corner and the filters (date and species): the corner's card scrolls away and the filters stick (see ZoneFilters). Under lg one column,
          and the filters are over the page */}
      <ChartSection series={series} zone={zone} limits={limits} speciesName={activeName} range={chosenRange} until={zone.hasta} days={days} onWindow={onWindow} calendar={calendar} forecast={forecast}>
        {({ chart }) => (
      <div className="grid gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_clamp(20rem,30%,30rem)] items-start lg:items-stretch">
        <div className="space-y-4 min-w-0">
          {!single && factsEl}
          {/* Moving the window asks for another day: the last thermometer stays, dimmed, until it arrives */}
          {snap.data == null && snap.status === 'loading' && <ThermometerSkeleton />}
          {snap.status === 'error' && <ObservatoryNotice error={snap.error} onRetry={snap.retry} />}
          {snap.data != null && (
            <div ref={setThermoNode} className={`transition-opacity ${snap.stale ? 'opacity-60' : ''}`}>
              <Thermometer snap={snap.data} note={thermoNote} dated={zone.mode !== 'now'} />
            </div>
          )}
          {chart}
          {/* One under the other: the left column is narrower than the page (the species filter takes the right one) */}
          <ForecastSection fc={forecast} zoneName={title} zone={zone} limits={limits} series={series} climate={climate} onPick={day => onWindow(day, days)} />
          <CalendarSection cal={calendar} series={series} zone={zone} limits={limits} speciesName={activeName} onPick={day => onWindow(day, days)} />
        </div>
        {!single && (
          <div className="flex flex-col gap-4 min-w-0">
            {cornerEl}
            {layout === 'column' && filtersEl}
          </div>
        )}
      </div>
        )}
      </ChartSection>

      {/* Under lg the filters are over the page: a bottom sheet, or a side panel on a short landscape screen. In a box
          of no size, so that the spacing between the zone's blocks does not move what is fixed to the screen */}
      {layout !== 'column' && <div className="contents">{filtersEl}</div>}
    </section>
  )
}
