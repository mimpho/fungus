// The scenes of BigCta: small flat illustrations on an 80 × 80 board, in the style of the icons of the zone (public/assets/images/icons):
// a cream plate, soft shapes, and the colours of the score bands (--ui-score-*-fill, dark theme, as literals because an illustration
// is the same in both themes).
// Every colour in this file is a commented exception of the colour tokens (T3): a CSS variable would follow the theme (the light score fills
// are other colours) and the scene would change in light. The five score hexes are BAND_HEX (src/lib/layerColors.js): change them together
// with --ui-score-*-fill of the dark block. Paper, ink and the weather blues are the illustration's own palette.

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
    <rect x="11" y="52" width="9" height="10" rx="2" fill="#f5645d" />
    <rect x="22" y="47" width="9" height="15" rx="2" fill="#cc824b" />
    <rect x="33" y="42" width="9" height="20" rx="2" fill="#ab9202" />
    <rect x="44" y="37" width="9" height="25" rx="2" fill="#889b4d" />
    <rect x="55" y="33" width="9" height="29" rx="2" fill="#4fa07c" />
    <path d="M9 62H68" stroke="#bdb293" strokeWidth="1.5" />
    <circle cx="60" cy="22" r="13" fill="#4fa07c" stroke="#f1ead8" strokeWidth="2.5" />
    <text x="60" y="27.5" textAnchor="middle" fontFamily="Cormorant Garamond, serif" fontWeight="600" fontSize="16" fill="#ffffff">82</text>
  </>
)

/** The calendar's days in the colour of their band, one marked. */
export const CalendarScene = () => {
  const rows = [
    ['#f5645d', '#cc824b', '#ab9202', '#ab9202'],
    ['#ab9202', '#889b4d', '#889b4d', '#4fa07c'],
    ['#889b4d', '#4fa07c', '#4fa07c', '#889b4d'],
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
    <rect x="10" y="16" width="24" height="26" rx="5" fill="#889b4d" />
    <path d="M13 36c1-9 5-12 9-12s8 3 9 12z" fill="#b5703f" />
    <rect x="20" y="36" width="4" height="6" rx="1.5" fill="#efe6cf" />
    <rect x="39" y="17" width="26" height="5" rx="2.5" fill="#4b4a33" />
    <rect x="39" y="26" width="29" height="3.5" rx="1.75" fill="#cfc4a4" />
    <rect x="39" y="32" width="24" height="3.5" rx="1.75" fill="#cfc4a4" />
    <rect x="39" y="38" width="27" height="3.5" rx="1.75" fill="#cfc4a4" />
    <rect x="10" y="48" width="30" height="9" rx="4.5" fill="#4fa07c" />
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
      return <rect key={i} x={9 + col * 10.6} y={27 + row * 13} width="9" height="10.5" rx="3" fill={on ? '#c4a06b' : '#ddd3b8'} />
    })}
    <rect x="10" y="55" width="30" height="3.5" rx="1.75" fill="#cfc4a4" />
  </>
)

/** Telling an edible mushroom from a toxic one: two tiles, a tick on the green one and a cross on the red one (the score colours). */
export const EdibleScene = () => (
  <>
    {PLATE}
    {[[10, '#4fa07c'], [43, '#f5645d']].map(([x, c], i) => (
      <g key={x}>
        <rect x={x} y="16" width="27" height="40" rx="6" fill={c} />
        <path d={`M${x + 4.5} 34c0-8 4-12 9-12s9 4 9 12z`} fill="#efe6cf" />
        <rect x={x + 11} y="34" width="5" height="6" rx="1.5" fill="#efe6cf" />
        <circle cx={x + 13.5} cy="48" r="6.5" fill="#f1ead8" />
        <path d={i === 0 ? `M${x + 10.5} 48l2.2 2.4 4-4.8` : `M${x + 11} 45.5l5 5M${x + 16} 45.5l-5 5`} fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ))}
    <rect x="10" y="59" width="60" height="3" rx="1.5" fill="#cfc4a4" />
  </>
)

export const FICHA_SCENES = [MushroomScene, CardScene, SeasonScene, EdibleScene]

// ── «Guardar rincón» ────────────────────────────────────────────────────────

const PIN = 'M46 12c-11 0-19 8.2-19 18 0 13.5 19 32 19 32s19-18.5 19-32c0-9.8-8-18-19-18z'

/** A map of folded paper (three panels, no compass) with a pin a little to the right: the point is remembered (the first thing a saved corner gives). */
export const PinScene = () => (
  <>
    <g strokeLinejoin="round" stroke="#bccb94" strokeWidth="1.5">
      <path d="M5 21L27 14V62L5 69z" fill="#dfe7c0" />
      <path d="M27 14L51 21V69L27 62z" fill="#cfdba6" />
      <path d="M51 21L74 14V62L51 69z" fill="#dfe7c0" />
    </g>
    <path d="M5 40c8-1 14 4 22 1 8-3 16 3 24 2 8-1 14-5 23-3" stroke="#a9cbd0" strokeWidth="3.5" strokeLinecap="round" fill="none" />
    <path d="M9 58c8-6 14-2 20-8" stroke="#b5703f" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="3 3" fill="none" />
    <path d="M55 30c4-6 9-6 13 0z" fill="#889b4d" />
    <path d="M9 30c3-5 7-5 10 0z" fill="#889b4d" />
    <ellipse cx="46" cy="56" rx="7" ry="2.2" fill="#000" opacity=".18" />
    <g transform="translate(46 56) scale(.6) translate(-46 -62)">
      <path d={PIN} fill="#a0514b" stroke="#f1ead8" strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="46" cy="30" r="7" fill="#f1ead8" />
    </g>
  </>
)

/** Mushrooms tagged to the corner: a card with the chips of the species found here. */
export const TagScene = () => (
  <>
    {PLATE}{HEAD(26)}
    <rect x="10" y="25" width="26" height="11" rx="5.5" fill="#4fa07c" />
    <rect x="39" y="25" width="26" height="11" rx="5.5" fill="#ab9202" />
    <rect x="10" y="39" width="20" height="11" rx="5.5" fill="#889b4d" />
    <rect x="33" y="39" width="26" height="11" rx="5.5" fill="#cc824b" />
    {[[17, 30.5], [46, 30.5], [17, 44.5], [40, 44.5]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.6" fill="#f1ead8" />)}
    <rect x="10" y="55" width="40" height="3.5" rx="1.75" fill="#cfc4a4" />
  </>
)

/** A note with a pencil. */
export const NoteScene = () => (
  <>
    {PLATE}{HEAD(20)}
    <rect x="10" y="26" width="52" height="3.5" rx="1.75" fill="#cfc4a4" />
    <rect x="10" y="33" width="44" height="3.5" rx="1.75" fill="#cfc4a4" />
    <rect x="10" y="40" width="48" height="3.5" rx="1.75" fill="#cfc4a4" />
    <rect x="10" y="47" width="30" height="3.5" rx="1.75" fill="#cfc4a4" />
    <g transform="rotate(38 56 52)">
      <rect x="52" y="30" width="8" height="30" rx="2" fill="#ab9202" />
      <path d="M52 60h8l-4 8z" fill="#efe6cf" />
      <path d="M54.5 64.5h3l-1.5 3.5z" fill="#4b4a33" />
      <rect x="52" y="30" width="8" height="5" rx="2" fill="#a0514b" />
    </g>
  </>
)

/** Photos of the place: two prints, the front one a bit of forest with a mushroom. */
export const PhotoScene = () => (
  <>
    <g transform="rotate(15 48 35)">
      <rect x="28" y="12" width="40" height="46" rx="4" fill="#f1ead8" stroke="#d8cdb0" strokeWidth="1.5" />
      <rect x="32" y="16" width="32" height="30" rx="2" fill="#c9b98f" />
    </g>
    <g transform="rotate(7 32 42)">
      <rect x="9" y="16" width="46" height="52" rx="4" fill="#f1ead8" stroke="#d8cdb0" strokeWidth="1.5" />
      <rect x="13" y="20" width="38" height="36" rx="2" fill="#bcd2d0" />
      <path d="M13 44c8-8 14-8 20-3 6-6 12-6 18 0v15H13z" fill="#4fa07c" />
      <path d="M13 50c9-5 17-4 24 0 5-3 9-3 14 0v6H13z" fill="#2f5d3f" />
      <circle cx="43" cy="28" r="4.5" fill="#f0c95a" />
      <path d="M26 53c0-6 3-8.5 6.500-8.5S39 47 39 53z" fill="#b5703f" />
      <rect x="30" y="52" width="5" height="4" rx="1.5" fill="#efe6cf" />
      <rect x="13" y="60" width="22" height="3.5" rx="1.75" fill="#cfc4a4" />
    </g>
    {/* The camera is turned the other way round than the board (rotate(-7deg) in map.css) so that it reads level */}
    <g transform="rotate(7 60 66)">
      <rect x="55" y="52" width="9" height="5" rx="2" fill="#4b4a33" />
      <rect x="44" y="55" width="32" height="22" rx="5" fill="#4b4a33" />
      <circle cx="60" cy="66" r="7.5" fill="#a9cbd0" />
      <circle cx="60" cy="66" r="3.5" fill="#4b4a33" />
      <circle cx="70" cy="60" r="1.6" fill="#f0c95a" />
    </g>
  </>
)

/** The corner as yours: a small map of the place, a pin on it and a heart stamped on its corner. */
export const HeartScene = () => (
  <>
    {PLATE}
    <rect x="10" y="20" width="54" height="40" rx="6" fill="#d9e3bd" />
    <path d="M10 48c10-9 18-7 26-12s16-9 28-6v24a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z" fill="#b9cc8d" />
    <path d="M12 56c12-4 18-12 30-12 8 0 14 4 22 2" stroke="#efe6cf" strokeWidth="3" strokeLinecap="round" fill="none" />
    <path d="M33 25c-5 0-8.5 3.7-8.5 8 0 6.5 8.5 15 8.5 15s8.5-8.5 8.5-15c0-4.3-3.5-8-8.5-8z" fill="#4b4a33" stroke="#f1ead8" strokeWidth="2" strokeLinejoin="round" />
    <circle cx="33" cy="33" r="3" fill="#f1ead8" />
    <circle cx="62" cy="20" r="13" fill="#a0514b" stroke="#f1ead8" strokeWidth="2.5" />
    <path d="M62 28.5c-6-3.8-8.5-7-8.5-10 0-2.5 1.9-4.2 4.1-4.2 1.8 0 3.4 1 4.4 2.8 1-1.8 2.6-2.8 4.4-2.8 2.2 0 4.1 1.7 4.1 4.2 0 3-2.5 6.2-8.5 10z" fill="#f1ead8" />
  </>
)

export const SAVE_SCENES = [PinScene, TagScene, NoteScene, PhotoScene, HeartScene]

// ── «Ver mis rincones» ──────────────────────────────────────────────────────

/** A map of folded paper (the one of «Guardar rincón», with no compass) and three pins spread over it: the corners one has saved. It is the only scene of its button, so it does not move. */
export const CornersMapScene = () => (
  <>
    <g strokeLinejoin="round" stroke="#bccb94" strokeWidth="1.5">
      <path d="M5 21L27 14V62L5 69z" fill="#dfe7c0" />
      <path d="M27 14L51 21V69L27 62z" fill="#cfdba6" />
      <path d="M51 21L74 14V62L51 69z" fill="#dfe7c0" />
    </g>
    <path d="M5 40c8-1 14 4 22 1 8-3 16 3 24 2 8-1 14-5 23-3" stroke="#a9cbd0" strokeWidth="3.5" strokeLinecap="round" fill="none" />
    <path d="M9 60c8-6 14-2 20-8" stroke="#b5703f" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="3 3" fill="none" />
    {[[22, 50], [42, 36], [60, 60]].map(([x, y], i) => (
      <g key={i} transform={`translate(${x} ${y}) scale(.5) translate(-46 -62)`}>
        <ellipse cx="46" cy="62" rx="10" ry="3.4" fill="#000" opacity=".2" />
        <path d={PIN} fill="#a0514b" stroke="#f1ead8" strokeWidth="3.5" strokeLinejoin="round" />
        <circle cx="46" cy="30" r="7" fill="#f1ead8" />
      </g>
    ))}
  </>
)

export const CORNERS_SCENES = [CornersMapScene]
