import { STICKER_IDS, stickerName } from '../../lib/cornerStickers'

// The stickers of a corner's description: flat, static illustrations on an 80 × 80 board with no plate, in the style of the
// icons of the zone (public/assets/images/icons): soft shapes and the muted palette of the BigCta scenes. Four of them are those
// icons themselves (map, compass, mountain, caution). Like the scenes, an illustration is the same in both themes, so the
// colours are literals (the illustration's own palette, not tokens).

const C = {
  cream: '#f1ead8', creamDark: '#d8cdb0', green: '#5f9b63', greenDark: '#3f7a4d', greenLight: '#8fbf86',
  red: '#cf5a3c', ochre: '#e8b84a', ochreDark: '#c98f2b', orange: '#d9822b', brown: '#8b6f47',
  slate: '#4a4943', slateLight: '#8a8d96', blue: '#6aa0c8', blueLight: '#cfe3ea', ice: '#9fc8e0', pink: '#e48a9a', skin: '#f0c9a0',
}

const ICON = name => () => <image href={`/assets/images/icons/${name}.png`} x="0" y="0" width="80" height="80" />

const Route = () => (
  <>
    <path d="M14 64C30 64 18 48 34 45S50 38 43 29S56 18 62 16" fill="none" stroke={C.red} strokeWidth="3.5" strokeLinecap="round" strokeDasharray="0.5 6.5" />
    <circle cx="14" cy="64" r="6" fill={C.greenDark} /><circle cx="14" cy="64" r="2.6" fill={C.cream} />
    <path d="M62 8a9 9 0 0 1 9 9c0 7-9 15-9 15s-9-8-9-15a9 9 0 0 1 9-9z" fill={C.red} /><circle cx="62" cy="17" r="3.4" fill={C.cream} />
    <circle cx="60" cy="58" r="13" fill={C.green} /><circle cx="60" cy="58" r="10" fill={C.cream} />
    <path d="M60 50l3.4 8-3.4 8-3.4-8z" fill={C.red} opacity=".9" /><path d="M60 50l3.4 8h-6.8z" fill={C.slate} opacity=".55" />
  </>
)

const Elevation = () => (
  <>
    <path d="M22 68L40 40l10 13 14-26 12 41z" fill={C.greenLight} />
    <path d="M64 27l-6 11 4-2 3 3 3-3 3-6z" fill={C.cream} opacity=".9" />
    <path d="M22 68L40 40l10 13" fill="none" stroke={C.green} strokeWidth="2" strokeLinejoin="round" />
    <path d="M11 68V24" stroke={C.ochreDark} strokeWidth="4" strokeLinecap="round" /><path d="M4 31l7-9 7 9" fill="none" stroke={C.ochreDark} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
  </>
)

const Spring = () => (
  <>
    <path d="M40 40V70" stroke={C.green} strokeWidth="4" strokeLinecap="round" />
    <ellipse cx="31" cy="58" rx="8" ry="4" transform="rotate(-25 31 58)" fill={C.greenLight} /><ellipse cx="49" cy="52" rx="8" ry="4" transform="rotate(25 49 52)" fill={C.greenLight} />
    {[0, 72, 144, 216, 288].map(a => <circle key={a} cx="40" cy="15" r="8.5" fill={C.pink} transform={`rotate(${a} 40 28)`} />)}
    <circle cx="40" cy="28" r="6.5" fill={C.ochre} />
  </>
)

const Summer = () => (
  <>
    {Array.from({ length: 8 }, (_, i) => <path key={i} d="M40 8v9" stroke={C.ochreDark} strokeWidth="4.5" strokeLinecap="round" transform={`rotate(${i * 45} 40 40)`} />)}
    <circle cx="40" cy="40" r="17" fill={C.ochre} /><circle cx="40" cy="40" r="17" fill="none" stroke={C.ochreDark} strokeWidth="2" opacity=".5" />
  </>
)

const Autumn = () => (
  <>
    <path d="M40 10C63 21 67 49 40 66 13 49 17 21 40 10z" fill={C.orange} />
    <path d="M40 10C51 22 53 44 40 66" fill="none" stroke="#a85f1c" strokeWidth="2" opacity=".7" />
    <path d="M40 66V75M40 34l-10-8M40 46l-12-9M40 34l10-8M40 46l12-9" stroke="#a85f1c" strokeWidth="2" strokeLinecap="round" fill="none" />
  </>
)

const Winter = () => (
  <>
    {Array.from({ length: 6 }, (_, i) => (
      <g key={i} transform={`rotate(${i * 60} 40 40)`} stroke={C.blue} strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M40 40V10M40 22l-7-7M40 22l7-7" />
      </g>
    ))}
    <circle cx="40" cy="40" r="5" fill={C.cream} stroke={C.blue} strokeWidth="3" />
  </>
)

const Kids = () => (
  <>
    <circle cx="26" cy="20" r="8" fill={C.skin} /><path d="M18 18a8 8 0 0 1 16 0c-3-3-12-3-16 0z" fill={C.brown} />
    <path d="M17 66V40a9 9 0 0 1 18 0v26z" fill={C.green} /><path d="M21 66v8M31 66v8" stroke={C.slate} strokeWidth="4" strokeLinecap="round" />
    <circle cx="58" cy="36" r="7" fill={C.skin} /><path d="M50 34a8 8 0 0 1 16 0z" fill={C.red} /><path d="M49 34h-3" stroke={C.red} strokeWidth="3" strokeLinecap="round" />
    <path d="M50 70V50a8 8 0 0 1 16 0v20z" fill={C.ochre} /><path d="M54 70v6M62 70v6" stroke={C.slate} strokeWidth="4" strokeLinecap="round" />
    <path d="M35 48l15 4" stroke={C.skin} strokeWidth="5" strokeLinecap="round" />
  </>
)

const MushroomLens = () => (
  <>
    <path d="M8 38C8 20 22 10 36 10s28 10 28 26c0 3-3 4-6 4H14c-3 0-6-1-6-2z" fill={C.red} />
    {[[20, 24, 4], [34, 19, 3.2], [46, 27, 4.2], [28, 32, 2.6]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={C.cream} opacity=".92" />)}
    <path d="M26 40h20l-2 24c0 4-16 4-16 0z" fill="#efe6cf" /><path d="M26 40h20l-.6 6H26.6z" fill={C.creamDark} opacity=".6" />
    <circle cx="52" cy="50" r="15" fill={C.blueLight} fillOpacity=".78" stroke="#9ab5ba" strokeWidth="4" />
    <path d="M45 44a9 9 0 0 1 8-3" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".8" />
    <path d="M63 61l10 11" stroke={C.slate} strokeWidth="7" strokeLinecap="round" />
  </>
)

const Bus = () => (
  <>
    <rect x="8" y="14" width="64" height="46" rx="10" fill={C.blue} />
    <rect x="14" y="21" width="52" height="18" rx="4" fill={C.blueLight} />
    <path d="M30 21v18M48 21v18" stroke={C.blue} strokeWidth="2.5" />
    <rect x="8" y="45" width="64" height="5" fill="#4a7fa8" opacity=".55" />
    <circle cx="19" cy="54" r="3" fill={C.ochre} /><circle cx="61" cy="54" r="3" fill={C.ochre} />
    <circle cx="23" cy="62" r="8" fill={C.slate} /><circle cx="23" cy="62" r="3.2" fill={C.cream} />
    <circle cx="57" cy="62" r="8" fill={C.slate} /><circle cx="57" cy="62" r="3.2" fill={C.cream} />
  </>
)

const Parking = () => (
  <>
    <rect x="9" y="9" width="62" height="62" rx="14" fill="#4f7fb8" /><rect x="14" y="14" width="52" height="52" rx="10" fill="none" stroke={C.cream} strokeWidth="2.5" />
    <text x="40" y="55" textAnchor="middle" fontFamily="DM Sans, sans-serif" fontWeight="700" fontSize="42" fill={C.cream}>P</text>
  </>
)

const Water = () => (
  <>
    <path d="M40 8C40 8 17 35 17 50a23 23 0 0 0 46 0C63 35 40 8 40 8z" fill={C.blue} />
    <path d="M28 52a12 12 0 0 0 9 11" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" opacity=".6" />
  </>
)

const Backpack = () => (
  <>
    <path d="M30 24a10 10 0 0 1 20 0" fill="none" stroke={C.slate} strokeWidth="4" strokeLinecap="round" />
    <rect x="18" y="20" width="44" height="52" rx="16" fill={C.greenDark} />
    <path d="M18 38c0-8 6-12 22-12s22 4 22 12c-8 4-36 4-44 0z" fill={C.green} />
    <rect x="26" y="48" width="28" height="18" rx="7" fill={C.green} /><path d="M26 54h28" stroke={C.greenDark} strokeWidth="2" />
    <circle cx="40" cy="38" r="3" fill={C.ochre} />
    <rect x="12" y="38" width="7" height="22" rx="3.5" fill={C.brown} /><rect x="61" y="38" width="7" height="22" rx="3.5" fill={C.brown} />
  </>
)

const Eat = () => (
  <>
    <circle cx="38" cy="46" r="21" fill={C.cream} stroke={C.creamDark} strokeWidth="2" /><circle cx="38" cy="46" r="14" fill="#efe6cf" stroke={C.creamDark} strokeWidth="1.5" />
    <path d="M31 42c2-5 9-6 12-1s-1 11-6 11-8-4-6-10z" fill={C.orange} /><circle cx="43" cy="50" r="3.4" fill={C.green} />
    <path d="M6 14v14a4 4 0 0 0 8 0V14M10 14v52" stroke={C.slateLight} strokeWidth="2.6" strokeLinecap="round" fill="none" />
    <path d="M62 66V26c0-3 2-8 6-8v48z" fill="none" />
    <rect x="62" y="38" width="12" height="32" rx="5" fill={C.greenDark} /><rect x="65" y="22" width="6" height="18" rx="2.6" fill={C.greenDark} /><rect x="64.5" y="18" width="7" height="6" rx="2" fill={C.ochreDark} />
    <rect x="62" y="48" width="12" height="9" fill={C.cream} opacity=".85" />
  </>
)

const Permit = () => (
  <>
    <rect x="13" y="8" width="44" height="58" rx="6" fill={C.cream} stroke={C.creamDark} strokeWidth="2" />
    <path d="M21 20h28M21 29h28M21 38h20" stroke={C.creamDark} strokeWidth="3.2" strokeLinecap="round" />
    <circle cx="55" cy="56" r="15" fill={C.green} stroke={C.cream} strokeWidth="3" /><path d="M48 56l5 5 9-10" fill="none" stroke={C.cream} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
  </>
)

const TrafficLight = () => (
  <>
    <rect x="23" y="6" width="34" height="68" rx="12" fill={C.slate} />
    <circle cx="40" cy="22" r="8.5" fill="#e0584d" /><circle cx="40" cy="40" r="8.5" fill={C.ochre} /><circle cx="40" cy="58" r="8.5" fill="#4fa07c" />
    <path d="M36 18a5 5 0 0 1 4-3" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".5" fill="none" />
  </>
)

const DRAW = {
  mapa: ICON('map'), brujula: ICON('compass'), montana: ICON('mountain'), aviso: ICON('caution'),
  ruta: Route, desnivel: Elevation, primavera: Spring, verano: Summer, otono: Autumn, invierno: Winter, ninos: Kids,
  setas: MushroomLens, bus: Bus, parking: Parking, agua: Water, mochila: Backpack, comer: Eat, permiso: Permit, semaforo: TrafficLight,
}

/** One sticker. `size` in px; `lang` names it for a screen reader (`decorative` hides it when its text is beside it). */
export function Sticker({ id, size = 40, lang = 'es', decorative = false, className = '' }) {
  const Draw = DRAW[id]
  if (!Draw) return null
  return (
    <svg
      viewBox="0 0 80 80"
      width={size}
      height={size}
      role={decorative ? 'presentation' : 'img'}
      aria-hidden={decorative ? 'true' : undefined}
      aria-label={decorative ? undefined : stickerName(id, lang)}
      data-sticker={id}
      className={`shrink-0 ${className}`}
    >
      <Draw />
    </svg>
  )
}

export { STICKER_IDS }
