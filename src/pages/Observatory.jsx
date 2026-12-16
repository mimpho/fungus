import { useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { isIosApp, useAppFullscreen, useFullscreen } from '../hooks/useImmersive'
import { useApp } from '../contexts/AppContext'
import { useObservatoryView } from '../hooks/useObservatoryView'
import { useSavedPoints } from '../hooks/useSavedPoints'
import { useIsLowLandscape, useIsPhone, useIsTouch, useIsWide } from '../hooks/useIsPhone'
import { useMapNavigation, TABS } from '../hooks/useMapNavigation'
import { useMapBusy } from '../hooks/useMapBusy'
import { ALL_EXCELLENT, useProbabilityLayer } from '../hooks/useProbabilityLayer'
import { useRainLayer } from '../hooks/useRainLayer'
import { rainAtPoint, rainGrid } from '../lib/rainLayer'
import { useTemperatureLayer } from '../hooks/useTemperatureLayer'
import { temperatureAtPoint } from '../lib/temperatureLayer'
import { useWindLayer } from '../hooks/useWindLayer'
import { windAtPoint, windGrid } from '../lib/windLayer'
import { pixelElevation, pixelScore, reliefGrid } from '../lib/reliefLayer'
import { useElevationRasterState } from '../hooks/useElevationRaster'
import { useClassRasterState } from '../hooks/useClassRaster'
import { useSpecies } from '../hooks/useSpecies'
import { useActiveSpecies } from '../hooks/useActiveSpecies'
import { useHeldWhile } from '../hooks/useHeldWhile'
import { isInCatalonia } from '../lib/catalonia'
import { lockScroll } from '../lib/scrollLock'
import { samePoint } from '../lib/observatoryView'
import { DEFAULT_METEO_LAYER, DEFAULT_RAIN_PRESET, DEFAULT_TEMPERATURE_VALUE, DEFAULT_WIND_VALUE } from '../lib/meteoLayers'
import { ObservatoryMap } from '../components/observatory/ObservatoryMap'
import { MapSearchBar } from '../components/observatory/MapSearchBar'
import { FOREST_TYPES } from '../lib/forestLayer'
import { SpeciesLayerPicker } from '../components/observatory/SpeciesLayerPicker'
import { layerDays } from '../components/observatory/DayBar'
import { MapFilterStrip } from '../components/observatory/MapFilterStrip'
import { useMapCorner } from '../hooks/useMapCorner'
import { MAP_COLUMN, MAP_FIELD, METEO_PANEL_PX, BESIDE_COLUMN_PX, LEFT_CREDITS_MAX_PX, LOCATE_GAP_PX, LOCATE_PX } from '../lib/mapColumn'
import { useKeepOverview } from '../hooks/useKeepOverview'
import { todayIso } from '../lib/layerDays'
import { handOffDay } from '../lib/zoneDate'
import { formatDay } from '../lib/thermometer'
import { MeteoPanel } from '../components/observatory/nav/MeteoPanel'
import { RainPanel } from '../components/observatory/nav/RainPanel'
import { TemperaturePanel } from '../components/observatory/nav/TemperaturePanel'
import { WindPanel } from '../components/observatory/nav/WindPanel'
import { ZonasPanel } from '../components/observatory/nav/ZonasPanel'
import { HabitatPanel } from '../components/observatory/nav/HabitatPanel'
import { ObservedZone } from '../components/observatory/ObservedZone'
import { CornerUrlContext } from '../components/observatory/cornerUrl'
import { ZoneLayer } from '../components/observatory/ZoneLayer'
import { useBackClose, useBackTakeOver } from '../hooks/useBackClose'
import { SavedPointsList } from '../components/observatory/SavedPoints'
import { ObsModal, isDialogAbove } from '../components/observatory/ObsModal'
import { PointPanel } from '../components/observatory/PointPanel'
import { TabRail } from '../components/observatory/nav/TabRail'
import { NavPanel } from '../components/observatory/nav/NavPanel'
import { LocateButton, ViewButton, ViewPanel, ZoomButtons } from '../components/observatory/nav/ViewControls'
import { MapLoadingBar } from '../components/observatory/nav/MapLoadingBar'
import { SpeciesSheet } from '../components/observatory/speciesSheet/SpeciesSheet'
import { PhoneTabBar, SHEET_MS } from '../components/observatory/nav/PhoneTabBar'

const BASEMAPS = ['satellite', 'streets', 'relief']
const NAV_PANEL_ID = 'obs-nav-panel'
const VIEW_PANEL_ID = 'obs-view-panel'
const TAB_TITLE = { data: 'obsTabMeteo', zones: 'obsTabZones', habitat: 'obsTabHabitat' }
// What the Meteo panel says over a layer that Hábitat · De la seta hides (Condiciones' for the rest)
const HIDDEN_BY_HABITAT = { rain: 'obsMeteoRainHiddenByHabitat', temperature: 'obsMeteoTempHiddenByHabitat', wind: 'obsMeteoWindHiddenByHabitat' }
// The panel beside the tab rail (from 1024px). Meteo's is wider, for the day bar's half year
// What the credits take over their own height: their 5px lift (map.css) and 2px to what is above
const CREDITS_GAP_PX = 7
const PANEL_PX = 360
// Desktop, to the right of the map: what a panel covers besides its own width (rail 16 + 76, gap 12, margin 16),
// and how far from the edge what sits at the top stops (rail 16 + 76, panel gap 12, gap 24)
const PANEL_CLEAR_EXTRA_PX = 120
const PANEL_TOP_EXTRA_PX = 128
// The short landscape layout: its narrow rail with its margins takes 76px at the right (the panel starts there), and
// what sits at the top of the map stops 8px before an open panel
const LOW_RAIL_PX = 76
const LOW_CARD_PX = 396 // the cards at the bottom left, where there is room for them
const HINT_MS = 6000 // how long «Haz clic en el mapa…» stays
const HINT_FADE_MS = 1500 // and how long it takes to fade out
// Zonas · «Mis rincones» checkbox and Bosque's checked classes, remembered in this browser (the Zonas switch keeps
// `fungus-obs-corners`, see useMapNavigation)
const CORNERS_ROW_KEY = 'fungus-obs-zones-corners'
const INTEREST_ROW_KEY = 'fungus-obs-zones-interest'
const FOREST_CLASSES_KEY = 'fungus-obs-forest-classes'
const ALL_FOREST = FOREST_TYPES.map(f => f.key)
// Hábitat's segment: the forest classes or the chosen species' habitat
const HABITAT_VIEW_KEY = 'fungus-obs-habitat-view'
function storedHabitatView() {
  try { return localStorage.getItem(HABITAT_VIEW_KEY) === 'species' ? 'species' : 'forest' } catch (_e) { return 'forest' }
}

function storedCornersRow() {
  try { return localStorage.getItem(CORNERS_ROW_KEY) !== 'off' } catch (_e) { return true }
}
function storedInterestRow() {
  try { return localStorage.getItem(INTEREST_ROW_KEY) !== 'off' } catch (_e) { return true }
}

// Stored as a JSON list of class keys; unknown keys are dropped, anything unreadable means all classes
function storedForestClasses() {
  try {
    const list = JSON.parse(localStorage.getItem(FOREST_CLASSES_KEY))
    if (Array.isArray(list)) return new Set(list.filter(k => ALL_FOREST.includes(k)))
  } catch (_e) { /* fall back to all */ }
  return new Set(ALL_FOREST)
}

// In fullscreen the map reaches the very top of the screen, under the phone's camera hole or notch: the search bar (and the hint
// under it) start below the safe area (`viewport-fit=cover` makes env() real), and never closer than 76px to the top edge: for the
// browsers that report no inset in fullscreen, and because the floating menu button sits above the search. `offset` is the usual distance from the map's top (12 for the bar, 80 for the hint).
function fullscreenTop(offset) {
  return {
    top: `max(calc(var(--safe-top) + ${offset}px), ${offset + 64}px)`,
    left: 'max(12px, calc(env(safe-area-inset-left, 0px) + 12px))',
    right: 'max(12px, calc(env(safe-area-inset-right, 0px) + 12px))',
  }
}

function store(key, value) {
  try { localStorage.setItem(key, value) } catch (_e) { /* per-viewer convenience only */ }
}

/**
 * /observatorio — the Observatory of any point in Catalonia (login required). The map is the page:
 * it fills the viewport under the header (Layout gives this route the full width).
 * Built in steps (see memory/pending.md, item 6). The view state (the observed point) lives in
 * the URL; the point just picked on the map, still without observing it, is local.
 */
export default function Observatory() {
  const { t, lang, user, isAuthenticated, authLoading, setAuthModal } = useApp()
  const { point: observed, until, days, initialMeteo, initialSpecies, initialCorner, setCorner, observe, clear, setWindow, setMeteo, setSpecies: writeSpecies } = useObservatoryView()
  const saved = useSavedPoints(isAuthenticated)
  // A link with `rincon` reopens that corner's dialog (see cornerUrl.jsx). Until the corners load nothing can be said of it;
  // then a corner that is not the user's (deleted, another's, made up) loses the parameters, and one that is is observed, so
  // that the zone's card (which has its toponym and keeps the point in the address) is what opens it.
  const [cornerInitial, setCornerInitial] = useState(initialCorner)
  const cornerUrl = useMemo(
    () => ({ initial: cornerInitial, consume: () => setCornerInitial(null), write: setCorner, clear: () => setCorner(null) }),
    [cornerInitial, setCorner],
  )
  useEffect(() => {
    if (!cornerInitial || saved.status !== 'ready') return
    const corner = saved.points.find(p => p.id === cornerInitial.id)
    if (!corner) {
      setCornerInitial(null)
      setCorner(null)
    } else if (!samePoint(observed, corner)) {
      observe(corner.lat, corner.lon, { replace: true })
    }
  }, [cornerInitial, saved.status, saved.points, observed]) // eslint-disable-line react-hooks/exhaustive-deps
  // A page opened on a point (URL) starts with that point's panel on the map
  const [pending, setPending] = useState(() => (observed ? { lat: observed.lat, lon: observed.lon } : null))
  const [flyTo, setFlyTo] = useState(null)
  // «Haz clic en el mapa…»: once per visit, for HINT_MS or until the map is used
  const [hintOn, setHintOn] = useState(true)
  const [hintGone, setHintGone] = useState(false) // taken out of the page once it has faded
  useEffect(() => {
    const timer = setTimeout(() => setHintOn(false), HINT_MS)
    return () => clearTimeout(timer)
  }, [])
  useEffect(() => {
    if (hintOn) return undefined
    const timer = setTimeout(() => setHintGone(true), HINT_FADE_MS + 100)
    return () => clearTimeout(timer)
  }, [hintOn])
  const [savedOpen, setSavedOpen] = useState(false)
  const [zonesOpen, setZonesOpen] = useState(false) // the list of the public points of interest
  const [listLabel, setListLabel] = useState(null) // a label the list opens filtered by (clicked on a corner's dialog)
  // The map's navigation: tabs Meteo / Zonas / Bosque, each with a switch remembered in this browser, and
  // one panel open at a time (memory/observatory-navigation-plan.md, T1). First visit: Meteo on, Zonas on
  // if the user has corners, Bosque off.
  // A link with a Meteo layer (`capa`) turns Meteo on, whatever this browser stored
  const nav = useMapNavigation({ hasCorners: saved.points.length > 0, cornersReady: saved.status === 'ready', dataFromUrl: Boolean(initialMeteo) })
  useEffect(() => { if (pending || observed || nav.openTab) setHintOn(false) }, [pending, observed, nav.openTab])
  // Meteo: one data layer at a time (Condiciones, Lluvia, Temp. and Viento). The day is shared by every layer. Switching Meteo off hides it but remembers
  // the layer, the species and the day. Opened from a link, they come from the URL.
  const meteoOn = nav.on.data
  const [meteoKind, setMeteoKind] = useState(initialMeteo?.layer ?? DEFAULT_METEO_LAYER)
  const [rainPreset, setRainPreset] = useState(initialMeteo?.preset ?? DEFAULT_RAIN_PRESET)
  const rainOn = meteoOn && meteoKind === 'rain'
  const [temperatureShownValue, setTemperatureShownValue] = useState(initialMeteo?.value ?? DEFAULT_TEMPERATURE_VALUE)
  const temperatureOn = meteoOn && meteoKind === 'temperature'
  const [windShownValue, setWindShownValue] = useState(initialMeteo?.windValue ?? DEFAULT_WIND_VALUE)
  const windOn = meteoOn && meteoKind === 'wind'
  // Probability layer (Meteo · Condiciones): one species at a time (null = the mean of the excellent ones)
  const probabilityOn = meteoOn && meteoKind === 'conditions'
  // The species is the whole map's (the search bar's second half, `seta` in the URL), not Meteo's: it stays with Meteo off
  const { speciesId: layerSpecies, setSpecies: setLayerSpecies } = useActiveSpecies({ initial: initialSpecies, onChange: writeSpecies })
  // The observed zone is a layer over the whole screen, open while the URL has the point. It shares the active species with the map
  // (it reads and writes the same one), but the map under it does not follow it: it keeps the species it had when the zone opened
  // and takes the final one when the zone closes, so it is not repainted for every change made up there. Nothing else of the map
  // changes with the zone (Meteo stays on or off as it was): the species is only a lens there
  const zoneOpen = Boolean(observed) && isAuthenticated
  const mapSpecies = useHeldWhile(zoneOpen, layerSpecies)
  const [layerDate, setLayerDate] = useState(initialMeteo?.day ?? null) // null = last day with data
  // Zonas: the switch draws the checked rows; only «Mis rincones» exists for now
  const [cornersRow, setCornersRowState] = useState(storedCornersRow)
  const setCornersRow = value => { setCornersRowState(value); store(CORNERS_ROW_KEY, value ? 'on' : 'off') }
  const cornersOn = nav.on.zones && cornersRow
  // «Zonas de interés»: the public points. A corner copied from one is not drawn over it (the zone's pin carries a tick instead)
  const [interestRow, setInterestRowState] = useState(storedInterestRow)
  const setInterestRow = value => { setInterestRowState(value); store(INTEREST_ROW_KEY, value ? 'on' : 'off') }
  const interestOn = nav.on.zones && interestRow
  const zoneIds = useMemo(() => new Set(saved.zones.map(z => z.id)), [saved.zones])
  const ownedZoneIds = useMemo(() => new Set(saved.points.map(p => p.source_point_id).filter(id => zoneIds.has(id))), [saved.points, zoneIds])
  const mapCorners = useMemo(() => (interestOn ? saved.points.filter(p => !ownedZoneIds.has(p.source_point_id)) : saved.points), [saved.points, interestOn, ownedZoneIds])
  // Forest type layer (Bosque): the forest raster by dominant type; the panel's checkboxes say which classes show
  const forestOn = nav.on.habitat
  const [forestShown, setForestShownState] = useState(storedForestClasses)
  const setForestShown = next => { setForestShownState(next); store(FOREST_CLASSES_KEY, JSON.stringify(ALL_FOREST.filter(k => next.has(k)))) }
  const shownSpecies = mapSpecies
  const { species: catalog } = useSpecies()
  // Hábitat · De la seta: stored «species» without an active species behaves as «forest». While it is shown, neither the
  // conditions picture nor the forest classes are drawn (they would read as one map on the same scale)
  const [habitatViewStored, setHabitatViewStored] = useState(storedHabitatView)
  const habitatView = layerSpecies ? habitatViewStored : 'forest'
  // Picking «De la seta» turns Meteo off: its Condiciones would be hidden by the habitat (same scale)
  const setHabitatView = value => { setHabitatViewStored(value); store(HABITAT_VIEW_KEY, value); if (value === 'species') nav.setOn('data', false) }
  const habitatShown = forestOn && habitatView === 'species'
  // The map's filter strip: the Meteo day while it is on and is not today (nothing to say when it is)
  const dayFilter = meteoOn && layerDate && layerDate !== todayIso() ? formatDay(layerDate, lang) : null
  // The URL says what Meteo shows while it is on (history replaced: Back does not walk through the days)
  useEffect(() => {
    setMeteo(meteoOn ? { layer: meteoKind, day: layerDate, preset: rainPreset, value: temperatureShownValue, windValue: windShownValue } : null)
  }, [meteoOn, meteoKind, layerDate, rainPreset, temperatureShownValue, windShownValue, setMeteo])
  const speciesLabel = id => {
    const s = (catalog ?? []).find(x => x.id === id)
    return s?.commonNames?.[0] || s?.scientificName || ''
  }
  // Switched on without a species: the mean of the excellent edibles that grow at each point
  // The layer's data is also loaded (not drawn) while a point is picked with the layer off: the
  // point's summary always shows the probability, the mean of the excellent edibles if no species is chosen
  // Applying a species switches Condiciones on (the species is shown through it): Meteo on and its Condiciones segment
  const showConditions = () => { if (!nav.on.data) nav.setOn('data', true); if (meteoKind !== 'conditions') setMeteoKind('conditions') }
  // With «De la seta» shown the species is being looked at there: Meteo stays as it is
  // A species chosen in the search unfolds its sheet; one that comes with the link leaves it folded
  const [speciesToOpen, setSpeciesToOpen] = useState(null)
  const chooseSpecies = id => { setLayerSpecies(id); setSpeciesToOpen(id); if (id && !habitatShown) showConditions() }
  const layerId = probabilityOn || pending || habitatShown ? (mapSpecies ?? ALL_EXCELLENT) : null
  const layer = useProbabilityLayer(isAuthenticated ? layerId : null, { date: layerDate ?? undefined })
  // Temp. (the whole map's too, hidden by Hábitat · De la seta) cannot be painted without the relief
  const temperatureShown = temperatureOn && !habitatShown
  const elevationState = useElevationRasterState((Boolean(layerId) || temperatureShown) && isAuthenticated)
  const forestState = useClassRasterState('forest', (Boolean(layerId) || forestOn) && isAuthenticated)
  const substrateState = useClassRasterState('substrate', Boolean(layerId) && isAuthenticated)
  const elevation = elevationState.raster
  const forest = forestState.raster
  const substrate = substrateState.raster
  const habitat = useMemo(() => ({ forest, substrate }), [forest, substrate])
  // The conditions picture waits for its rasters: before them it would spill past the border (a failed one does not hold it)
  const habitatLoading = Boolean(layerId) && [elevationState, forestState, substrateState].some(s => s.status === 'idle' || s.status === 'loading')
  const forestTypes = useMemo(() => (forestOn && !habitatShown && forest ? { raster: forest, active: forestShown } : null), [forestOn, habitatShown, forest, forestShown])
  const temperature = useTemperatureLayer({ date: layerDate ?? undefined, enabled: temperatureShown && isAuthenticated })
  const temperatureData = temperatureShown ? temperature.data : null
  const temperatureMap = useMemo(() => (temperatureData && elevation ? { data: temperatureData, raster: elevation, value: temperatureShownValue } : null), [temperatureData, elevation, temperatureShownValue])
  const reliefFailed = elevationState.status === 'error'
  // Viento (the whole map's too, hidden by Hábitat · De la seta, arrows included)
  const windShown = windOn && !habitatShown
  const wind = useWindLayer({ date: layerDate ?? undefined, enabled: windShown && isAuthenticated })
  const windData = windShown ? wind.data : null
  const windMap = useMemo(() => (windData ? { data: windData, value: windShownValue } : null), [windData, windShownValue])
  // Lluvia: the whole map's, with no species. Hábitat · De la seta hides it like Condiciones
  const rainShown = rainOn && !habitatShown
  const rain = useRainLayer(rainPreset, { date: layerDate ?? undefined, enabled: rainShown && isAuthenticated })
  const rainMap = rainShown ? rain.data : null
  // The habitat picture waits for the layer's species block, the elevation and the forest raster; the soil may fail (the map then
  // counts altitude and forest, and says so). A species with nothing to judge by shows a line instead.
  const speciesBlock = !Array.isArray(layer.data?.species) ? layer.data?.species : null
  const habitatReady = habitatShown && Boolean(speciesBlock && elevation && forest && (substrate || substrateState.status === 'error'))
  const habitatMap = useMemo(() => (habitatReady ? { elevation, species: speciesBlock, rasters: { forest, substrate } } : null), [habitatReady, elevation, speciesBlock, forest, substrate])
  const habitatInfo = habitatShown ? {
    status: !habitatReady ? 'loading'
      : speciesBlock.elevation_min_m == null && !speciesBlock.forest_classes && !speciesBlock.substrate_factors ? 'noinfo' : 'ready',
    noForest: habitatReady && !speciesBlock.forest_classes,
    noSoil: habitatReady && !substrate,
  } : null
  // What the layer paints at the spot picked on the map ({ score, count }; null = nothing there)
  const layerValue = useMemo(() => {
    const data = layer.data
    // wait for the relief: without it the value would be the flat mean of the cells, then jump
    if (!pending || !elevation || !data?.cells?.length || layer.status === 'loading') return undefined
    try {
      return pixelScore(reliefGrid(elevation, data.cells), data, habitat, pending.lat, pending.lon)
    } catch (_e) { return undefined }
  }, [pending, layer.data, layer.status, elevation, habitat])
  // With Lluvia drawn, the card's figure instead. `ready` only for the answer to the window and day asked now,
  // so the figure of the previous ones never shows under new dates
  const rainCells = rain.data?.cells
  const rainSurface = useMemo(() => (pending && rainCells?.length ? rainGrid(rainCells) : null), [Boolean(pending), rainCells]) // eslint-disable-line react-hooks/exhaustive-deps
  const rainValue = useMemo(() => {
    if (!pending || !rainShown) return null
    if (rain.status === 'error') return { status: 'error' }
    if (rain.status !== 'ready') return { status: 'loading' }
    return { status: 'ready', ...rainAtPoint(rain.data, rainSurface, pending.lat, pending.lon) }
  }, [pending, rainShown, rain.status, rain.data, rainSurface])
  // With Temp. drawn, the three temperatures there, from the map's own computation (same grid, same relief)
  const temperatureCells = temperature.data?.cells
  const temperatureSurface = useMemo(() => (pending && elevation && temperatureCells?.length ? reliefGrid(elevation, temperatureCells) : null), [Boolean(pending), elevation, temperatureCells]) // eslint-disable-line react-hooks/exhaustive-deps
  const temperatureValue = useMemo(() => {
    if (!pending || !temperatureShown) return null
    if (temperature.status === 'error' || reliefFailed) return { status: 'error' }
    if (temperature.status !== 'ready' || !elevation) return { status: 'loading' }
    return { status: 'ready', ...temperatureAtPoint(temperature.data, temperatureSurface, pending.lat, pending.lon) }
  }, [pending, temperatureShown, temperature.status, temperature.data, temperatureSurface, elevation, reliefFailed])
  // With Viento drawn, the wind there, from the map's own computation (the arrows read it too)
  const windCells = wind.data?.cells
  const windSurface = useMemo(() => (pending && windCells?.length ? windGrid(windCells) : null), [Boolean(pending), windCells]) // eslint-disable-line react-hooks/exhaustive-deps
  const windValue = useMemo(() => {
    if (!pending || !windShown) return null
    if (wind.status === 'error') return { status: 'error' }
    if (wind.status !== 'ready') return { status: 'loading' }
    return { status: 'ready', shown: windShownValue, ...windAtPoint(wind.data, windSurface, pending.lat, pending.lon) }
  }, [pending, windShown, windShownValue, wind.status, wind.data, windSurface])
  // The point's height from the map's own relief, for when the elevation service gives none
  const pendingElevation = useMemo(() => {
    if (!pending || !elevation || !layer.data?.cells?.length) return null
    try { return pixelElevation(reliefGrid(elevation, layer.data.cells), pending.lat, pending.lon) } catch (_e) { return null }
  }, [pending, elevation, layer.data])
  // The map is the page. An observed zone is a layer over the whole screen (the header too), like a full-screen dialog:
  // it is open while the URL has the point. Its cross closes it (the point leaves the URL) and the point's card stays on the
  // map, with «Observar», which opens the zone again from scratch. The map stays mounted and untouched under the layer.
  // Under 1024px a map panel, the point's card and the search do not fit side by side: the map then has the phone's
  // layout (the tabs as a bottom bar, everything that opens as a sheet). Except on a short landscape screen (`low`),
  // where the sheets would have no height: it keeps the side panels, all 360px wide, with a rail of icons
  const low = useIsLowLandscape()
  const wide = useIsWide()
  const compact = !wide && !low
  const touch = useIsTouch()
  // A mouse in a short window still needs the zoom buttons; they go beside «My location», and the panel ends over them
  const lowZoom = low && !touch
  const handset = useIsPhone() // a phone's own width: only for what is about the device (fullscreen under its camera)
  const [mapInst, setMapInst] = useState(null) // the Leaflet map, for the desktop zoom buttons
  const [drawing, setDrawing] = useState(false) // the map is working out a layer's picture
  const [headerSlot, setHeaderSlot] = useState(null) // where the zone puts its title: the header of the layer
  // A zone opened from the list inside another one takes the focus: the button that had opened the list is gone
  const focusZone = useRef(false)
  const takeOver = useBackTakeOver()
  // Inside the zone, Back closes the list of saved points first
  useBackClose(savedOpen && zoneOpen, () => setSavedOpen(false))
  // The map over the whole screen (the site's header too) and, where the browser allows it, the browser's own
  // fullscreen (iPhone Safari has none: there only the header goes). The state follows the browser leaving fullscreen by itself.
  // Starts on when the browser is already in fullscreen (the page was left through the menu and opened again)
  const [fullscreenState, setFullscreenState] = useState(() => Boolean(document.fullscreenElement || document.webkitFullscreenElement))
  // Fullscreen that was not asked for here (F11, an app not yet updated to `standalone`): the map is laid out so from
  // the start, with no switch to turn it off
  const appFullscreen = useAppFullscreen()
  const fullscreen = fullscreenState || appFullscreen
  // The phone's fullscreen reaches under the camera hole (see fullscreenTop). In the iPhone's installed app the status bar
  // stays, so there fullscreen is laid out as the app without it
  const safeTop = fullscreen && handset && !isIosApp()
  // The zone's layer too, in any phone's fullscreen: its title reaches the middle, where the camera is, so its header comes
  // down 8px, or what puts the title's line (about 48px down) 4px below a taller safe area. The bar of filters follows
  const anyFullscreen = useFullscreen()
  const zoneDrop = handset && anyFullscreen && !isIosApp() ? 'max(8px, calc(var(--safe-top) - 44px))' : '0px'
  const { noHeader, setMapState } = useOutletContext()
  useEffect(() => { setMapState({ fullscreen, covered: Boolean(zoneOpen) }) }, [fullscreen, zoneOpen, setMapState])
  useEffect(() => () => setMapState({ fullscreen: false, covered: false }), [setMapState])
  const [speciesH, setSpeciesH] = useState(0) // the species' bar (or card) on the phone: the point's sheet rides above it
  // The point's sheet folds when another sheet is unfolded, and only unfolds when it is itself tapped (or a new point is picked)
  const [pointFolded, setPointFolded] = useState(false)
  const [sheetH, setSheetH] = useState(0) // height of the point's sheet on the phone, for the map to keep the point above it
  const [barH, setBarH] = useState(0) // height the phone's tab bar covers (with a tab's sheet open, the sheet too)
  // The phone layout's bottom right corner (see `useMapCorner`): whether «My location» fits beside the column of the bar and
  // the sheets, and whether the map's credits do too
  const corner = useMapCorner(mapInst)
  const besideColumn = corner.mapW >= BESIDE_COLUMN_PX
  const creditsLeft = compact && corner.mapW > 0 && corner.mapW <= LEFT_CREDITS_MAX_PX
  const creditsBeside = !creditsLeft && besideColumn && corner.mapW - METEO_PANEL_PX >= corner.creditsW
  // The top of whatever the column holds: the tab bar (with a tab's sheet open, the sheet too), the species' bar and the point's
  // sheet. These two are a stack that rises from 24 px under the tab bar's top (they overlap it), so with either of them its
  // top is 24 px lower than the bar's plus their heights
  const onStack = speciesH > 24 || Boolean(pending)
  const bothSheets = speciesH > 24 && Boolean(pending) // the species' bar then overlaps the foot of the point's sheet by 24 px
  const stackTop = (onStack ? Math.max(0, barH - 24) : barH) + (speciesH > 24 ? speciesH : 0) + (pending ? sheetH : 0) - (bothSheets ? 24 : 0)
  // Credits go on top of the column: at the left up to LEFT_CREDITS_MAX_PX, and wider whenever they do not fit beside it
  const creditsLift = compact && !creditsBeside ? stackTop : 0
  // «My location»: LOCATE_GAP_PX over the corner when it fits beside the column, else over the column's top, in the credits' row
  // (they are at the left, and wrap before reaching it). Only credits in the corner are under it, and it clears them
  const locateAt = creditsBeside ? CREDITS_GAP_PX + corner.creditsH : (besideColumn ? 0 : stackTop) + LOCATE_GAP_PX
  const nativeFullscreen = () => document.fullscreenElement || document.webkitFullscreenElement
  function enterFullscreen() {
    setFullscreenState(true)
    const el = document.documentElement
    const request = el.requestFullscreen ?? el.webkitRequestFullscreen
    try { request?.call(el)?.catch?.(() => {}) } catch (_e) { /* the page-level fullscreen is enough */ }
  }
  function exitFullscreen() {
    setFullscreenState(false)
    if (!nativeFullscreen()) return
    const exit = document.exitFullscreen ?? document.webkitExitFullscreen
    try { exit?.call(document)?.catch?.(() => {}) } catch (_e) { /* already out */ }
  }
  useEffect(() => {
    const onChange = () => { if (!nativeFullscreen()) setFullscreenState(false) }
    document.addEventListener('fullscreenchange', onChange)
    document.addEventListener('webkitfullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      document.removeEventListener('webkitfullscreenchange', onChange)
    }
  }, [])
  // The map page does not scroll: the map is the page (a drag from the header would otherwise move it up on a phone), and what
  // is behind the full-screen map or the zone's layer must not scroll either. The login card (not signed in) scrolls as usual
  useEffect(() => {
    if (!isAuthenticated && !fullscreen && !zoneOpen) return undefined
    return lockScroll()
  }, [isAuthenticated, fullscreen, zoneOpen])
  const [basemap, setBasemap] = useState(() => {
    try {
      const saved = localStorage.getItem('fungus-obs-basemap')
      return BASEMAPS.includes(saved) ? saved : 'satellite'
    } catch (_e) { return 'satellite' }
  })

  function chooseBasemap(value) {
    setBasemap(value)
    try { localStorage.setItem('fungus-obs-basemap', value) } catch (_e) { /* per-viewer convenience only */ }
  }

  // On the phone the sheet folds in SHEET_MS and changing the base map keeps the thread busy: switch it once the fold is done,
  // or the sheet stays half-folded (labels clipped) while the tiles load
  const foldTimer = useRef(null)
  useEffect(() => () => clearTimeout(foldTimer.current), [])
  function chooseBasemapAfterFold(value) {
    clearTimeout(foldTimer.current)
    foldTimer.current = setTimeout(() => chooseBasemap(value), SHEET_MS + 40)
  }
  // The fullscreen switch of the phone's Vista sheet: the sheet folds first, then the page changes (the same reason)
  function setFullscreenAfterFold(on) {
    nav.close()
    clearTimeout(foldTimer.current)
    foldTimer.current = setTimeout(() => (on ? enterFullscreen() : exitFullscreen()), SHEET_MS + 40)
  }

  // What the map is waiting for, for the loading bar on its top edge (only layers that are on count)
  const { busy, failed } = useMapBusy(useMemo(() => [
    { id: 'conditions', label: t.obsLayerProbability, on: probabilityOn || habitatShown, loading: layer.status === 'loading', error: layer.status === 'error', retry: layer.retry },
    { id: 'rain', label: t.obsLayerRain, on: rainShown, loading: rain.status === 'loading', error: rain.status === 'error', retry: rain.retry },
    { id: 'temperature', label: t.obsLayerTemperature, on: temperatureShown, loading: temperature.status === 'loading' || elevationState.status === 'loading', error: temperature.status === 'error' || reliefFailed, retry: temperature.status === 'error' ? temperature.retry : elevationState.retry },
    { id: 'wind', label: t.obsLayerWind, on: windShown, loading: wind.status === 'loading', error: wind.status === 'error', retry: wind.retry },
    { id: 'elevation', label: t.obsLayerProbability, on: probabilityOn || habitatShown, loading: elevationState.status === 'loading', error: false },
    { id: 'substrate', label: t.obsLayerProbability, on: probabilityOn || habitatShown, loading: substrateState.status === 'loading', error: false },
    { id: 'forest', label: t.obsTabHabitat, on: forestOn || probabilityOn, loading: forestState.status === 'loading', error: forestOn && forestState.status === 'error', retry: forestState.retry },
    { id: 'corners', label: t.obsLayerCorners, on: cornersOn, loading: saved.status === 'loading', error: saved.status === 'error', retry: saved.reload },
    { id: 'drawing', label: '', on: true, loading: drawing, error: false },
  ], [drawing, t, probabilityOn, habitatShown, rainShown, rain.status, rain.retry, temperatureShown, temperature.status, temperature.retry, reliefFailed, elevationState.retry, windShown, wind.status, wind.retry, forestOn, cornersOn, layer.status, layer.retry, elevationState.status, substrateState.status, forestState.status, forestState.retry, saved.status, saved.reload]))

  // A tab or Vista opens its panel. With the compact layout
  // (one sheet at a time) opening a tab's sheet or Vista also drops the picked point.
  // With the compact layout the sheets work as an accordion: only one is unfolded. A tab's sheet folds the point's sheet and the
  // species' card (they stay in view, folded); unfolding one of them closes the tab's sheet. Wider, they sit side by side.
  const [speciesCloseSignal, setSpeciesCloseSignal] = useState(0)
  function toggleNav(tab) {
    if (nav.openTab !== tab) {
      if (compact) setPointFolded(true)
      setSpeciesCloseSignal(n => n + 1)
    }
    nav.toggleTab(tab)
  }
  // The species' card went up (or down): unfolding it closes a tab's sheet
  const [speciesOpen, setSpeciesOpen] = useState(false)
  const onSpeciesOpenChange = value => {
    setSpeciesOpen(value)
    if (!value) return
    if (compact) nav.close()
    if (compact || low) setPointFolded(true)
  }
  // While one sheet is unfolded, the folded ones halve, to leave more of the map
  const [pointShownFolded, setPointShownFolded] = useState(false) // also true when its own handle folded it
  const miniSheets = compact && (Boolean(nav.openTab) || speciesOpen || Boolean(pending && !pointShownFolded))
  // Tapping the point's folded sheet unfolds it: the others fold or close
  // (on a short landscape screen the panel is at the other side and stays)
  const expandPoint = () => { setPointFolded(false); setSpeciesCloseSignal(n => n + 1); if (compact) nav.close() }
  // Short landscape: the cards at the left do not fit under the search. The unfolded one, only one at a time, has the
  // whole column: the search, the day pill and the other card's bar come back when it folds or closes
  const pointUp = low && Boolean(pending) && !pointShownFolded
  const speciesUp = low && speciesOpen
  const cardUp = pointUp || speciesUp
  const slimCards = low && Boolean(pending) && Boolean(layerSpecies) // both folded: one line each

  // Esc, one layer at a time: the phone's fullscreen, then the zone's layer, then an open panel, then the point's card
  // (through a ref: the listener must see the current zone)
  const closePanelRef = useRef(() => {})
  const desktopPanel = !compact && nav.openTab
  const sidePanelPx = nav.openTab === 'data' && !low ? METEO_PANEL_PX : PANEL_PX
  // What sits at the top of the map stops before the open panel
  const besidePanel = desktopPanel ? { right: sidePanelPx + (low ? LOW_RAIL_PX + 8 : PANEL_TOP_EXTRA_PX) } : undefined
  const railClear = low ? 'right-[76px]' : 'right-[104px]' // clear of the rail, with no panel open
  const anyPanel = Boolean(nav.openTab)
  // Without the header the floating menu button takes the top right corner: on the phone the search stops before it (in the
  // map's fullscreen the button sits above the search instead), and on desktop the tabs start under it
  const searchRight = compact ? (noHeader && !safeTop ? 'right-[76px]' : 'right-3') : desktopPanel ? '' : railClear
  useEffect(() => {
    if (!pending && !fullscreen && !zoneOpen && !anyPanel) return
    const onKey = e => {
      if (e.key !== 'Escape' || isDialogAbove()) return // a dialog on top takes this Esc
      if (fullscreen && !appFullscreen) exitFullscreen()
      else if (zoneOpen) closeZone()
      else if (anyPanel) nav.close() // a map panel goes before the point's card
      else closePanelRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pending, fullscreen, zoneOpen, anyPanel]) // eslint-disable-line react-hooks/exhaustive-deps

  // Closing the zone's layer: the point's card stays on the map (the layer was opened from it, or from a link to the point)
  function closeZone() {
    if (observed) setPending({ lat: observed.lat, lon: observed.lon })
    clear()
  }

  function closePanel() {
    setPending(null)
  }
  closePanelRef.current = closePanel

  function handlePick(lat, lon) {
    if (!isInCatalonia(lat, lon)) {
      // Outside Catalonia there is nothing to look up (the API would answer 422): the pick is dropped without a notice
      setPending(null)
      return
    }
    setPointFolded(false)
    if (low) setSpeciesCloseSignal(n => n + 1)
    setPending({ lat, lon })
  }

  // A tap on the phone's map while a tab's sheet or Vista is open only closes it (a second tap picks the point)
  function handleMapTap(lat, lon) {
    if (compact && nav.openTab) { nav.close(); return }
    handlePick(lat, lon)
  }

  // A search result is a pick that also moves the map to it (on the phone it takes the place of an open sheet)
  function handleSearchSelect(point) {
    if (compact) nav.close()
    handlePick(point.lat, point.lon)
    setFlyTo({ ...point, n: Date.now() })
  }

  // «My location»: a pick at the device's position that also moves the map to it; false when it is outside Catalonia
  function handleLocate(lat, lon) {
    if (!isInCatalonia(lat, lon)) return false
    if (compact) nav.close()
    handlePick(lat, lon)
    setFlyTo({ lat, lon, n: Date.now() })
    return true
  }

  function handleObserve(point) {
    // From the map the zone opens on the Meteo day, a forecast one too; on «now» for the map's default day, the
    // last one with data and today (`handOffDay`). From the list inside a zone, the next point keeps that zone's date and days
    const lastDate = layerDays(rainShown ? rain.data : temperatureShown ? temperature.data : windShown ? wind.data : layer.data).lastDate
    const mapDay = !zoneOpen && (probabilityOn || rainOn || temperatureOn || windOn) ? layerDate : null
    const zoneUntil = handOffDay(mapDay, { lastDate, today: todayIso() }) ?? undefined
    if (!samePoint(observed, point)) {
      focusZone.current = zoneOpen
      // Chosen in the list over a zone, the new one takes the list's history entry: Back goes to the previous zone
      observe(point.lat, point.lon, { until: zoneUntil, replace: takeOver() })
    }
    // The point's card stays on the map under the layer, for when the layer is closed
    setPending({ lat: point.lat, lon: point.lon })
    setSavedOpen(false)
    nav.close() // the zone takes the screen
  }

  // A corner chosen in «Mis rincones»: its zone opens and the corner's dialog over it (the same path as a link with `rincon`)
  function handleOpenCorner(corner) {
    handleObserve(corner)
    setCornerInitial({ id: corner.id, edit: false })
  }

  // The observed zone: the content of the layer over the map
  const zoneEl = observed && (
    <ObservedZone
      key={`${observed.lat},${observed.lon}`}
      onOpenList={label => { setListLabel(label); setSavedOpen(true) }}
      point={observed}
      saved={saved}
      until={until}
      days={days}
      onWindow={setWindow}
      speciesId={layerSpecies}
      onSpeciesChange={setLayerSpecies}
      headerSlot={headerSlot}
    />
  )
  // Condiciones, the first segment of the Meteo panel. `layerOn`: the layer is on (its data is then on its way or here)
  const conditionsFor = layerOn => (
    <SpeciesLayerPicker
      speciesId={layerSpecies}
      speciesName={layerSpecies ? speciesLabel(layerSpecies) : null}
      onClearSpecies={() => setLayerSpecies(null)}
      layer={layer}
      date={layerDate}
      forestApplied={Boolean(forest && elevation && (layerSpecies ? layer.data?.species?.forest_classes : layer.data))}
      soilApplied={Boolean(substrate && elevation && (layerSpecies ? layer.data?.species?.substrate_factors : layer.data))}
      onDateChange={setLayerDate}
      layerOn={layerOn}
    />
  )
  // A tab's panel, the same on both devices (beside the rail on desktop, in the bar's sheet on the phone)
  const navPanel = (tab, { flat = false, className = '' } = {}) => (
    <NavPanel
      id={NAV_PANEL_ID}
      title={t[TAB_TITLE[tab]]}
      on={nav.on[tab]}
      // Switching Meteo on while Hábitat shows the species turns Hábitat off: the two maps would be on the same scale
      onSwitch={value => {
        nav.setOn(tab, value)
        if (tab === 'data' && value && habitatShown) nav.setOn('habitat', false)
        if (tab === 'habitat' && value && habitatView === 'species') nav.setOn('data', false) // Hábitat back on with «De la seta» chosen
      }}
      flat={flat}
      className={className}
    >
      {tab === 'data' && (
        <MeteoPanel
          kind={meteoKind}
          onKind={setMeteoKind}
          conditions={conditionsFor(probabilityOn)}
          rain={(
            <RainPanel
              layer={rain}
              preset={rainPreset}
              onPreset={setRainPreset}
              date={layerDate}
              onDateChange={setLayerDate}
              layerOn={rainShown}
            />
          )}
          temperature={(
            <TemperaturePanel
              layer={temperature}
              relief={elevationState}
              value={temperatureShownValue}
              onValue={setTemperatureShownValue}
              date={layerDate}
              onDateChange={setLayerDate}
              layerOn={temperatureShown}
            />
          )}
          wind={(
            <WindPanel
              layer={wind}
              value={windShownValue}
              onValue={setWindShownValue}
              date={layerDate}
              onDateChange={setLayerDate}
              layerOn={windShown}
            />
          )}
          hiddenNote={habitatShown && meteoOn ? t[HIDDEN_BY_HABITAT[meteoKind] ?? 'obsMeteoHiddenByHabitat'] : null}
        />
      )}
      {tab === 'zones' && (
        <ZonasPanel
          corners={{
            checked: cornersRow,
            onChange: setCornersRow,
            count: saved.status === 'ready' ? saved.points.length : null,
            onList: () => { setListLabel(null); setSavedOpen(true) },
          }}
          interest={{ checked: interestRow, onChange: setInterestRow, count: saved.zonesStatus === 'ready' ? saved.zones.length : null, onList: () => setZonesOpen(true) }}
        />
      )}
      {tab === 'habitat' && (
        <HabitatPanel
          active={forestShown}
          onChange={setForestShown}
          loaded={Boolean(forest)}
          view={habitatView}
          onView={setHabitatView}
          speciesName={layerSpecies ? speciesLabel(layerSpecies) : null}
          habitat={habitatInfo}
        />
      )}
    </NavPanel>
  )
  // The points of interest as a list: the same cards as the corners'; choosing one closes it and picks the spot on the map, where its card is
  // The administrator also sees there his unpublished points of interest (drafts, faded and tagged as on the map); no one else can have one
  const isAdmin = user?.role === 'admin'
  const zonesAsSaved = useMemo(
    () => ({
      status: saved.zonesStatus === 'idle' ? 'loading' : saved.zonesStatus,
      points: isAdmin ? [...saved.zones, ...saved.points.filter(p => p.kind === 'point_of_interest' && !p.is_public)] : saved.zones,
      error: saved.zonesError,
      reload: saved.reload,
    }),
    [saved.zonesStatus, saved.zones, saved.points, saved.zonesError, saved.reload, isAdmin],
  )
  const pickZone = zone => {
    setZonesOpen(false)
    handleSearchSelect({ lat: zone.lat, lon: zone.lon })
  }
  const savedList = <SavedPointsList saved={saved} observed={observed} onSelect={handleOpenCorner} initialLabel={listLabel} />

  // With all of Catalonia in view, the map moves it clear of whatever panels, cards and sheets are up (and back)
  const mapRootRef = useRef(null)
  useKeepOverview(mapInst, mapRootRef, [nav.openTab, Boolean(pending), layerSpecies, compact, low, cardUp, fullscreen, Boolean(dayFilter), barH, speciesH, sheetH].join('|'))

  if (authLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-cream/40 text-sm animate-pulse">{t.cargando}</div>
      </div>
    )
  }

  return (
    // No `anim-up` on the map page: its opacity animation (fill `both`) leaves a stacking context around the page, which
    // traps the fullscreen map (fixed, z-150) under the site's header (z-40). Only the login card fades in.
    <CornerUrlContext.Provider value={cornerUrl}>
    <div className={isAuthenticated ? undefined : 'anim-up'}>
      {!isAuthenticated ? (
        <div className="max-w-7xl mx-auto px-4 py-8 space-y-6 pb-20">
          <div className="min-w-0">
            <h2 className="font-display text-4xl font-semibold text-cream">{t.obsTitle}</h2>
            <p className="text-muted text-sm mt-1">{t.obsSubtitle}</p>
          </div>
        <section className="glass rounded-2xl p-8 text-center max-w-2xl mx-auto">
          <h3 className="font-display text-2xl text-cream mb-2">{t.obsLoginTitle}</h3>
          <p className="text-cream/60 text-sm mb-6 max-w-sm mx-auto">{t.obsLoginBody}</p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={() => setAuthModal('register')}
              className="px-6 py-3 rounded-lg bg-bar hover:bg-bar-hover text-white text-sm font-medium transition-all"
            >
              {t.registrarse}
            </button>
            <button
              onClick={() => setAuthModal('login')}
              className="px-6 py-3 rounded-lg glass obs-btn text-cream text-sm font-medium hover:[background-color:var(--ui-surface-hover)] transition-all"
            >
              {t.iniciarSesion}
            </button>
          </div>
        </section>
        </div>
      ) : (
        <>
          {/* The map fills the viewport under the header (--header-h is published by Layout). The minimum height is only
              for the full side panels' layout: on a short screen it would push the controls below it */}
          <div className={`${noHeader ? 'h-[100dvh]' : 'h-[calc(100dvh-var(--header-h,5.5rem))]'} ${compact || low ? '' : 'min-h-[420px]'}`}>
          <div ref={mapRootRef} className={`${fullscreen ? 'fixed inset-0 z-[150]' : 'relative h-full'} ${creditsLeft ? 'obs-credits-left' : ''} isolate overflow-hidden`} style={{ '--obs-bottom-clear': `${creditsLift}px`, '--obs-credits-max': `${corner.mapW - LOCATE_PX - LOCATE_GAP_PX}px` }}>
            <ObservatoryMap
              observed={observed}
              pending={pending}
              saved={mapCorners}
              showSaved={cornersOn}
              zones={saved.zones}
              showZones={interestOn}
              ownedZoneIds={ownedZoneIds}
              pinLabel={t.obsCornerPinLabel}
              layer={probabilityOn && !habitatShown ? layer.data : null}
              habitatMap={habitatMap}
              rainLayer={rainMap}
              temperatureLayer={temperatureMap}
              windLayer={windMap}
              elevation={elevation}
              habitat={habitat}
              habitatLoading={habitatLoading}
              forestTypes={forestTypes}
              onPick={compact ? handleMapTap : handlePick}
              leafletZoom={false}
              onMap={setMapInst}
              onDrawing={setDrawing}
              label={t.obsMapLabel}
              basemap={basemap}
              flyTo={flyTo}
              dataSources={[(probabilityOn || rainShown || temperatureShown || windShown || pending) && 'Open-Meteo', forestOn && 'CREAF'].filter(Boolean).join('|') || null}
              centerAbove={compact ? { top: 72, bottomPx: barH + (speciesH > 24 ? speciesH - 24 : 0) + (pending ? sheetH : 0) } : desktopPanel ? { top: 0, rightPx: sidePanelPx + PANEL_CLEAR_EXTRA_PX } : null}
              className="h-full"
            />
            {/* The hint is a toast under the search (it used to sit on the tab bar): it goes after a few seconds, or as soon as the map is used */}
            {!hintGone && !pending && !observed && !cardUp && !(compact && nav.openTab) && (
              <div style={{ transitionDuration: `${HINT_FADE_MS}ms`, ...(safeTop ? fullscreenTop(dayFilter ? 130 : 80) : besidePanel) }} className={`absolute z-[1100] ${safeTop ? '' : dayFilter ? 'top-[calc(var(--safe-top)+130px)] left-3' : 'top-[calc(var(--safe-top)+80px)] left-3'} ${compact ? 'right-3' : desktopPanel ? '' : railClear} pointer-events-none transition-opacity ease-out motion-reduce:transition-none ${hintOn ? 'opacity-100' : 'opacity-0'}`}>
                <div className={compact ? MAP_FIELD : ''}>
                  <p role="status" className="w-fit max-w-[30rem] bg-coffee shadow-float rounded-xl px-3 py-2 text-xs text-white">
                    {t.obsMapHint}
                  </p>
                </div>
              </div>
            )}
            {/* From 1024px: My location, Vista and the zoom at the bottom right, one radius and one width; Vista's panel opens to their left. Narrower, Vista is the
                tab bar's fourth button and the map is zoomed with the fingers */}
            {/* Short landscape: Vista is the rail's fourth button, only «My location» is under it, and a finger zooms by itself */}
            {low && (
              <>
                <div data-map-cover="" className="absolute z-[1100] right-3 bottom-6">
                  <LocateButton low onLocate={handleLocate} className="relative" />
                </div>
                {lowZoom && (
                  <div data-map-cover="" className="absolute z-[1100] right-[76px] bottom-7">
                    <ZoomButtons map={mapInst} />
                  </div>
                )}
              </>
            )}
            {!compact && !low && (
              <>
                <div data-map-cover="" className="absolute z-[1100] right-4 bottom-5 flex flex-col items-end gap-2.5">
                  <LocateButton desktop onLocate={handleLocate} className="relative" />
                  <ViewButton open={nav.openTab === 'view'} onClick={() => toggleNav('view')} panelId={VIEW_PANEL_ID} />
                  <ZoomButtons map={mapInst} />
                </div>
                {nav.openTab === 'view' && (
                  <div data-map-cover="" className="absolute z-[1100] right-[104px] bottom-5 w-[360px]">
                    <ViewPanel id={VIEW_PANEL_ID} basemap={basemap} onBasemap={chooseBasemap} onClose={nav.close} fullscreen={fullscreen} onFullscreen={appFullscreen ? null : setFullscreenAfterFold} />
                  </div>
                )}
              </>
            )}
            {/* Phone layout: «My location» at the bottom right. With room beside the column it stays in the corner; narrower, it rides above whatever the column holds, beside the map's credits */}
            {compact && (
              <LocateButton
                onLocate={handleLocate}
                className="absolute z-[1100]"
                style={{ right: LOCATE_GAP_PX, bottom: locateAt }}
              />
            )}
            {/* Desktop: the tabs at the top right; a panel opens to the left of them */}
            {!compact && (
              <>
                <div data-map-cover="" className={`absolute z-[1100] ${noHeader ? 'top-[calc(var(--safe-top)+80px)]' : low ? 'top-[calc(var(--safe-top)+12px)] [@media(max-height:380px)]:top-[calc(var(--safe-top)+8px)]' : 'top-[calc(var(--safe-top)+1rem)]'} ${low ? 'right-3' : 'right-4'}`}>
                  <TabRail openTab={nav.openTab} on={nav.on} onToggle={toggleNav} panelId={NAV_PANEL_ID} low={low} onView={() => toggleNav('view')} viewPanelId={VIEW_PANEL_ID} />
                </div>
                {(TABS.includes(nav.openTab) || (low && nav.openTab === 'view')) && (
                  <div
                    data-map-cover=""
                    className={`absolute z-[1100] flex ${low
                      ? `top-[calc(var(--safe-top)+12px)] right-[76px] ${lowZoom ? 'max-h-[calc(100%-88px-var(--safe-top))]' : 'max-h-[calc(100%-36px-var(--safe-top))]'}`
                      : 'top-[calc(var(--safe-top)+1rem)] right-[104px] max-h-[calc(100%-2rem-var(--safe-top))]'}`}
                    style={{ width: sidePanelPx }}
                  >
                    {nav.openTab === 'view'
                      ? <ViewPanel id={VIEW_PANEL_ID} basemap={basemap} onBasemap={chooseBasemap} onClose={nav.close} fullscreen={fullscreen} onFullscreen={appFullscreen ? null : setFullscreenAfterFold} className="w-full max-h-full overflow-y-auto overscroll-contain" />
                      : navPanel(nav.openTab, { className: 'w-full max-h-full overflow-y-auto overscroll-contain' })}
                  </div>
                )}
              </>
            )}
            {/* The conditions and rain panels show their own error: the map's notice is for when they are closed */}
            <MapLoadingBar busy={busy} failed={['conditions', 'rain', 'temperature', 'wind'].includes(failed?.id) && nav.openTab === 'data' ? null : failed} />
            {/* Phone: the tabs as a bar at the bottom; a tab's panel grows out of it as a sheet */}
            {compact && (
              <PhoneTabBar
                openTab={nav.openTab}
                on={nav.on}
                onToggle={toggleNav}
                panelId={NAV_PANEL_ID}
                viewPanelId={VIEW_PANEL_ID}
                renderPanel={tab => (tab === 'view'
                  ? <ViewPanel id={VIEW_PANEL_ID} basemap={basemap} onBasemap={chooseBasemapAfterFold} onClose={nav.close} flat fullscreen={fullscreen} onFullscreen={appFullscreen ? null : setFullscreenAfterFold} />
                  : navPanel(tab, { flat: true }))}
                reservePx={(speciesH > 24 ? speciesH - 24 : 0) + (pending ? Math.max(0, sheetH - 24) : 0)}
                onHeight={setBarH}
              />
            )}
            {/* Desktop: the search never reaches the rail, nor an open panel (see `besidePanel`) */}
            <div className={`absolute z-[1115] ${cardUp ? 'invisible' : ''} ${safeTop ? '' : 'top-[calc(var(--safe-top)+0.75rem)] left-3'} ${searchRight} pointer-events-none`} style={safeTop ? fullscreenTop(12) : besidePanel}>
              <div data-map-cover="" className={compact ? MAP_FIELD : 'w-full max-w-[30rem]'}>
                <MapSearchBar onPlace={handleSearchSelect} speciesId={layerSpecies} onSpecies={chooseSpecies} className="pointer-events-auto w-full" />
              </div>
            </div>
            {/* The active filters, under the search with the same gap the search has under the header (14 px): the Meteo day when it is not today */}
            {dayFilter && (
              <div className={`absolute z-[1114] ${cardUp ? 'invisible' : ''} ${safeTop ? '' : 'top-[calc(var(--safe-top)+80px)] left-3'} ${compact ? 'right-3' : desktopPanel ? '' : railClear} pointer-events-none`} style={safeTop ? fullscreenTop(80) : besidePanel}>
                <MapFilterStrip className={compact ? MAP_FIELD : ''} dayLabel={dayFilter} onEdit={() => { if (nav.openTab !== 'data') toggleNav('data') }} onClearDay={() => setLayerDate(null)} />
              </div>
            )}
            {/* The point's sheet and the species' sheet are one stack in the page's flow (from the bottom: species, point), so folding or
                unfolding one moves the ones above it with it and none ever leaves a gap. Phone: above the tab bar, as bottom sheets.
                Desktop (and tablet): the same two blocks as cards, in a column at the bottom left. */}
            <div
              className={compact
                ? `absolute inset-x-0 z-[1100] flex flex-col justify-end pointer-events-none ${MAP_COLUMN}`
                : `absolute z-[1100] left-3 w-[396px] ${cardUp ? 'top-[calc(var(--safe-top)+12px)] bottom-3 justify-start' : 'bottom-3 justify-end'} ${low
                    ? (cardUp ? '' : dayFilter ? 'max-h-[calc(100%-124px)]' : 'max-h-[calc(100%-72px)]')
                    : `max-w-[calc(100%-6rem)] ${dayFilter ? 'max-h-[calc(100%-9rem)]' : 'max-h-[calc(100%-6rem)]'}`} flex flex-col gap-2 pointer-events-none`}
              style={compact
                ? { top: safeTop ? fullscreenTop(dayFilter ? 130 : 72).top : `calc(var(--safe-top) + ${dayFilter ? 130 : 72}px)`, bottom: Math.max(0, barH - 24) }
                // short and narrow, the cards give way to an open panel (and to the rail without one)
                : low ? { maxWidth: `min(${LOW_CARD_PX}px, calc(100% - ${12 + (desktopPanel ? sidePanelPx + LOW_RAIL_PX + 8 : LOW_RAIL_PX)}px))` } : undefined}
            >
              {/* `contents`: the two cards stay blocks of the column; hidden, a card keeps its state */}
              {pending && (
                <div className={speciesUp ? 'hidden' : 'contents'}>
                <PointPanel point={pending} saved={saved} layerValue={layerValue} elevationM={pendingElevation} layerSpeciesName={shownSpecies ? speciesLabel(shownSpecies) : null} layerLoading={layerValue === undefined && layer.status !== 'error'} rainValue={rainValue} temperatureValue={temperatureValue} windValue={windValue} onObserve={handleObserve} onClose={closePanel} sheet={compact} folded={(compact || low) && pointFolded} slim={slimCards} mini={miniSheets} onExpand={compact || low ? expandPoint : undefined} onSheetHeight={setSheetH} onFoldedChange={setPointShownFolded} onOpenList={label => { setListLabel(label); setSavedOpen(true) }} />
                </div>
              )}
              <div className={pointUp && !speciesUp ? 'hidden' : 'contents'}>
              <SpeciesSheet column={low} slim={slimCards} speciesId={layerSpecies} lens={habitatShown ? 'habitat' : probabilityOn ? 'conditions' : null} onClear={() => setLayerSpecies(null)} phone={compact} mini={miniSheets} onOpenChange={onSpeciesOpenChange} onStackHeight={setSpeciesH} closeSignal={speciesCloseSignal} openRequest={speciesToOpen} onOpenRequestDone={() => setSpeciesToOpen(null)} />
              </div>
            </div>
          </div>
          </div>

          {/* The observed zone: a layer over the whole screen (the header too), above the map, which stays mounted under it */}
          {zoneOpen && (
            <ZoneLayer
              key={`${observed.lat},${observed.lon}`}
              onClose={closeZone}
              drop={zoneDrop}
              setHeaderSlot={setHeaderSlot}
              autoFocus={focusZone.current}
              onAutoFocused={() => { focusZone.current = false }}
            >
              {zoneEl}
            </ZoneLayer>
          )}
        </>
      )}

      {zonesOpen && (
        <ObsModal title={t.obsLayerInterest} onClose={() => setZonesOpen(false)} wide list>
          <SavedPointsList saved={zonesAsSaved} observed={pending ?? observed} onSelect={pickZone} emptyText={t.obsZonesEmpty} regionLabel={t.obsLayerInterest} variant="zones" />
        </ObsModal>
      )}
      {savedOpen && (
        <ObsModal title={t.obsSavedListTitle} onClose={() => setSavedOpen(false)} wide list>
          {savedList}
        </ObsModal>
      )}
    </div>
    </CornerUrlContext.Provider>
  )
}
