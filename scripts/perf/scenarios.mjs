// Scenarios as data. `auth: true` needs FUNGUS_PERF_EMAIL / FUNGUS_PERF_PASSWORD.
// `url` is opened as a navigation; `then` are steps inside the running app (no reload).
// Points are public landmarks inside Catalonia: never a foraging spot (CLAUDE.md).

const POINT = 'lat=41.7679&lon=2.3978' // the example of lib/observatoryView.js

export const SCENARIOS = [
  { id: 'health', auth: false, path: null, api: '/health', note: 'API alone: cold start or awake' },
  { id: 'home', auth: false, path: '/', note: 'The app shell, no login' },
  { id: 'map-default', auth: true, path: '/observatorio', note: 'Observatory, default layer (Condiciones, excellent edibles)' },
  { id: 'layer-rain', auth: true, path: '/observatorio?capa=lluvia', note: 'Rain layer' },
  { id: 'layer-temperature', auth: true, path: '/observatorio?capa=temperatura', note: 'Temperature layer' },
  { id: 'layer-wind', auth: true, path: '/observatorio?capa=viento', note: 'Wind layer' },
  { id: 'map-old-date', auth: true, path: '/observatorio?capa=condiciones&dia={daysAgo:40}', note: 'Condiciones on a date 40 days ago (not stored anywhere)' },
  { id: 'map-scrub', auth: true, path: '/observatorio?capa=condiciones', note: 'Condiciones, then the day bar moved back 5 days with the arrow key, one press after another',
    then: [{ click: 'Meteo' }, ...Array.from({ length: 5 }, () => ({ press: 'ArrowLeft', slider: 0 }))] },
  { id: 'map-species', auth: true, path: '/observatorio?capa=condiciones&seta=esp-001', note: 'Condiciones for one species (computed when asked)' },
  { id: 'zone-open', auth: true, path: `/observatorio?${POINT}`, note: 'Observed zone: the point\'s six requests' },
  { id: 'zone-date', auth: true, path: `/observatorio?${POINT}`, note: 'Observed zone, then its date moved 3 times',
    then: [{ query: `${POINT}&hasta={daysAgo:3}` }, { query: `${POINT}&hasta={daysAgo:6}` }, { query: `${POINT}&hasta={daysAgo:9}` }] },
  { id: 'zone-species', auth: true, desktopOnly: true, path: `/observatorio?${POINT}`, note: 'Observed zone, then two species picked from its list (clicks)',
    then: [{ clickLabel: 'Mirar ', nth: 0 }, { clickLabel: 'Mirar ', nth: 1 }] },
]

/** `{daysAgo:N}` → YYYY-MM-DD, N days before today (UTC). */
export function fill(text) {
  return text.replace(/\{daysAgo:(\d+)\}/g, (_, n) => new Date(Date.now() - Number(n) * 864e5).toISOString().slice(0, 10))
}
