// The scenes of BigCta: small flat illustrations on an 80 × 80 board, in the style of the icons of the zone (public/assets/images/icons):
// a cream plate, soft shapes, and the colours of the score bands (--ui-score-*-fill, dark theme, as literals because an illustration
// is the same in both themes).

const PLATE = <rect x="4" y="10" width="70" height="58" rx="8" fill="#f1ead8" stroke="#d8cdb0" strokeWidth="1.5" />
const HEAD = w => <rect x="10" y="15" width={w} height="5" rx="2.5" fill="#cfc4a4" />
const IMG = { x: 0, y: 0, width: 80, height: 80 }

const DAYS = { es: ['Dom', 'Lun'], ca: ['Dg', 'Dl'], en: ['Sun', 'Mon'] }

// ── «Observar zona» ──────────────────────────────────────────────────────────────────────────────────────────

/** The map with its compass: the map hands over to the data. */
export const MapScene = () => <image href="/assets/images/icons/map.png" {...IMG} />

/** Five bars, from the lowest band to the highest, and the score. */
export const ScoreScene = () => (
  <>
    {PLATE}{HEAD(22)}
    <rect x="11" y="52" width="9" height="10" rx="2" fill="#a0514b" />
    <rect x="22" y="47" width="9" height="15" rx="2" fill="#d58b54" />
    <rect x="33" y="42" width="9" height="20" rx="2" fill="#ccab54" />
    <rect x="44" y="37" width="9" height="25" rx="2" fill="#9eb263" />
    <rect x="55" y="33" width="9" height="29" rx="2" fill="#448165" />
    <path d="M9 62H68" stroke="#bdb293" strokeWidth="1.5" />
    <circle cx="60" cy="22" r="13" fill="#448165" stroke="#f1ead8" strokeWidth="2.5" />
    <text x="60" y="27.5" textAnchor="middle" fontFamily="Cormorant Garamond, serif" fontWeight="600" fontSize="16" fill="#fff">82</text>
  </>
)

/** The calendar's days in the colour of their band, one marked. */
export const CalendarScene = () => {
  const rows = [
    ['#a0514b', '#d58b54', '#ccab54', '#ccab54'],
    ['#ccab54', '#9eb263', '#9eb263', '#448165'],
    ['#9eb263', '#448165', '#448165', '#9eb263'],
  ]
  return (
    <>
      {PLATE}{HEAD(26)}
      {rows.map((row, r) => row.map((fill, c) => (
        <rect key={`${r}-${c}`} x={10 + c * 14} y={25 + r * 13} width="12" height="11" rx="3" fill={fill} />
      )))}
      <rect x="36" y="36" width="16" height="15" rx="4" fill="none" stroke="#4b4a33" strokeWidth="2.5" />
    </>
  )
}

/** Two day cards of the weather, as the zone's: one with sun, the other with rain and wind. */
export const WeatherScene = ({ lang }) => {
  const [d1, d2] = DAYS[lang] || DAYS.es
  const wind = <path d="M0 0h5a1.4 1.4 0 1 0-1.3-1.8M0 2.3h7.5" stroke="#f4ebe1" strokeWidth="1" strokeLinecap="round" fill="none" opacity=".75" />
  return (
    <g fontFamily="DM Sans, sans-serif" fill="#f4ebe1">
      {PLATE}
      <rect x="8" y="16" width="30" height="46" rx="5" fill="#4a4943" />
      <text x="12" y="25" fontSize="6" fontWeight="700">{d1} <tspan fontWeight="400" opacity=".8">30</tspan></text>
      <g stroke="#e8b84a" strokeWidth="1.3" strokeLinecap="round" fill="none">
        <circle cx="17" cy="35" r="3.4" />
        <path d="M17 28.6v1.4M17 40v1.4M10.6 35H12M22 35h1.4M12.5 30.5l1 1M21.5 38.5l1 1M21.5 31.5l1-1M12.5 39.5l1-1" />
      </g>
      <text x="26" y="35" fontSize="8.5" fontWeight="700">18</text>
      <text x="26" y="42" fontSize="6" opacity=".8">8</text>
      <rect x="12" y="49" width="2.4" height="3" rx=".8" fill="#6aa0c8" />
      <text x="17" y="52" fontSize="5">0 mm</text>
      <g transform="translate(11.5 57.2)">{wind}</g>
      <text x="20" y="59.2" fontSize="4.3">15 km/h</text>

      <rect x="42" y="16" width="30" height="46" rx="5" fill="#4a4943" />
      <text x="46" y="25" fontSize="6" fontWeight="700">{d2} <tspan fontWeight="400" opacity=".8">31</tspan></text>
      <g stroke="#7fb0d6" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M14.6 37.8h7.2a3 3 0 0 0 .2-6 4.2 4.2 0 0 0-8 1.1 2.5 2.5 0 0 0 .6 4.9z" transform="translate(34 -1.5)" />
        <path d="M49 40.5l-.8 2M52 40.5l-.8 2M55 40.5l-.8 2" />
      </g>
      <text x="62" y="35" fontSize="8.5" fontWeight="700">12</text>
      <text x="62" y="42" fontSize="6" opacity=".8">7</text>
      <rect x="46" y="48" width="2.4" height="5" rx=".8" fill="#6aa0c8" />
      <text x="51" y="52" fontSize="5">6 mm</text>
      <g transform="translate(45.5 57.2)">{wind}</g>
      <text x="54" y="59.2" fontSize="4.3">28 km/h</text>
    </g>
  )
}

export const OBSERVE_SCENES = [MapScene, ScoreScene, CalendarScene, WeatherScene]

// ── «Ver ficha» ──────────────────────────────────────────────────────────────────────────────────────────────

/** The mushroom of the icons. */
export const MushroomScene = () => <image href="/assets/images/icons/mushroom.png" {...IMG} />

/** A species' card: a picture, a title, a few lines and the edibility. */
export const CardScene = () => (
  <>
    {PLATE}
    <rect x="10" y="16" width="24" height="26" rx="5" fill="#9eb263" />
    <path d="M13 36c1-9 5-12 9-12s8 3 9 12z" fill="#b5703f" />
    <rect x="20" y="36" width="4" height="6" rx="1.5" fill="#efe6cf" />
    <rect x="39" y="17" width="26" height="5" rx="2.5" fill="#4b4a33" />
    <rect x="39" y="26" width="29" height="3.5" rx="1.75" fill="#cfc4a4" />
    <rect x="39" y="32" width="24" height="3.5" rx="1.75" fill="#cfc4a4" />
    <rect x="39" y="38" width="27" height="3.5" rx="1.75" fill="#cfc4a4" />
    <rect x="10" y="48" width="30" height="9" rx="4.5" fill="#448165" />
    <rect x="15" y="51.3" width="20" height="2.4" rx="1.2" fill="#f1ead8" />
    <rect x="10" y="59" width="56" height="3" rx="1.5" fill="#cfc4a4" />
  </>
)

/** The fruiting months: twelve tiles, four of them lit. */
export const SeasonScene = () => (
  <>
    {PLATE}{HEAD(26)}
    {Array.from({ length: 12 }, (_, i) => {
      const col = i % 6, row = Math.floor(i / 6)
      const on = i >= 7 && i <= 10
      return <rect key={i} x={9 + col * 10.6} y={27 + row * 13} width="9" height="10.5" rx="3" fill={on ? '#448165' : '#ddd3b8'} />
    })}
    <rect x="10" y="55" width="30" height="3.5" rx="1.75" fill="#cfc4a4" />
  </>
)

/** The edibility shield of the icons. */
export const EdibleScene = () => <image href="/assets/images/icons/excellent.png" {...IMG} />

export const FICHA_SCENES = [MushroomScene, CardScene, SeasonScene, EdibleScene]
