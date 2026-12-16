/**
 * AdminDesignSystem — /admin/design-system (admin only, see App.jsx).
 *
 * The palette and the app's real components in dark and light at once, and a contrast table measured live from the browser's
 * computed values. It changes no colour: it shows what src/styles/tokens.css holds. Text in Spanish only, as the other admin pages.
 *
 * Both themes at once: the page forces the app to dark while it is open (and puts the user's choice back on leaving) and wraps the light
 * column in a `data-theme="light"` container. Custom properties are resolved where they are declared, so a token written as `var()` or
 * `color-mix()` in :root and not redeclared in the light block would keep its dark value inside that container; `derivedForLight`
 * (src/lib/designSystem.js) finds them and the container redeclares them (the list is shown in section 3).
 * The point's and the species' sheets are shown with example data and with their clicks stopped: nothing here asks the server anything.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../contexts/AppContext'
import { BigCta } from '../components/observatory/BigCta'
import { OBSERVE_SCENES, FICHA_SCENES, SAVE_SCENES } from '../components/observatory/BigCtaScenes'
import { RoundArrow } from '../components/observatory/RoundArrow'
import { ObsSelect } from '../components/observatory/ObsSelect'
import { CornerBrief } from '../components/observatory/CornerBrief'
import { CARD } from '../components/observatory/CornerCard'
import { PointPanel } from '../components/observatory/PointPanel'
import { SpeciesCardBody } from '../components/observatory/speciesSheet/SpeciesCardBody'
import { TINT } from '../components/observatory/speciesSheet/SpeciesSlot'
import { NavPanel } from '../components/observatory/nav/NavPanel'
import { TabRail } from '../components/observatory/nav/TabRail'
import { LayerLegend } from '../components/observatory/nav/LayerLegend'
import { NavCheckbox } from '../components/observatory/nav/NavCheckbox'
import { ScorePill } from '../components/ui/ScorePill'
import { Tabs } from '../components/ui/Tabs'
import { ActiveFilterChip } from '../components/ui/ActiveFilterChip'
import { BTN_PRIMARY, BTN_SECONDARY } from '../components/observatory/SavedPointParts'
import { EdibilityTag, MODAL } from '../lib/helpers'
import { SCORE_BANDS } from '../lib/scoreBands'
import { LEGEND_BANDS } from '../lib/layerColors'
import {
  readDeclarations, derivedForLight, traceToken, resolveColor, flatten, over, contrastRatio, toHex,
} from '../lib/designSystem'

// ── Example data (no server) ─────────────────────────────────────────────────────────────────────────────────────────────
const SAMPLE_POINT = { lat: 41.5, lon: 1.5 }
const SAMPLE_ANSWER = {
  toponym: { label: 'Zona de ejemplo', name: 'Zona de ejemplo', comarca: 'Comarca de ejemplo' },
  point: { elevation_m: 1000 },
  forest: true,
  forest_under_point: true,
  macrotype: 'conifera',
  radius_m: 250,
  land_cover: { name: 'Bosque de coníferas' },
  habitat: {
    forest: { pinar_silvestre: 0.55, hayedo: 0.25, encinar: 0.1 },
    soil: { acid: 0.6, mixed: 0.3 },
    soil_ph: { acid: [5, 6], mixed: [6, 7] },
  },
}
const NO_CORNERS = { find: () => null, refresh() {} }
const SAMPLE_ROW = { id: 'ejemplo', name: 'Seta de ejemplo', scientific: 'Boletus exemplum', edibility: 'excelente', photo: null }
const SAMPLE_SPECIES = { id: 'ejemplo', fruitingMonths: [9, 10, 11] }
// No photos, so the brief asks the server nothing
const SAMPLE_CORNER = { id: 'ejemplo', name: 'Mi rincón de ejemplo', kind: null, notes: 'Subiendo por la pista aparece el pinar.', species_ids: [], labels: [], photo_count: 0, has_header: false }
const NOOP = () => {}

// ── Frame: one block in dark and in light, side by side ─────────────────────────────────────────────────────────────────────
const PAGE_BG = 'var(--color-page)'

function Themed({ theme, lightFix, children, innerRef, className = '' }) {
  return (
    <div
      ref={innerRef}
      data-theme={theme}
      style={{ background: PAGE_BG, color: 'var(--color-cream)', ...(theme === 'light' ? lightFix : null) }}
      className={`rounded-2xl p-4 min-w-0 ${className}`}
    >
      <p className="text-[11px] uppercase tracking-[1.4px] opacity-60 mb-3">{theme === 'light' ? 'Light' : 'Dark'}</p>
      {children}
    </div>
  )
}

function Pair({ lightFix, children, className = '' }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Themed theme="dark" className={className}>{children}</Themed>
      <Themed theme="light" lightFix={lightFix} className={className}>{children}</Themed>
    </div>
  )
}

function Section({ n, title, intro, children }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-3xl text-cream">{n}. {title}</h2>
        {intro && <p className="text-sm text-cream/70 mt-1 max-w-3xl">{intro}</p>}
      </div>
      {children}
    </section>
  )
}

const Label = ({ children }) => <p className="text-[11px] uppercase tracking-[1.2px] opacity-70 mb-2">{children}</p>

/** Stops clicks on the real components that would act (save a species, open a form): the page asks the server nothing. */
function NoClicks({ children }) {
  return <div onClickCapture={e => { e.preventDefault(); e.stopPropagation() }}>{children}</div>
}

// ── 1. Typography ────────────────────────────────────────────────────────────────────────────────────────────────────────
// What the app really sets (tailwind.config.js: `font-display` Cormorant Garamond, `font-sans` DM Sans; base.css: html 18 px so 1 rem = 18 px).
const TYPE_ROWS = [
  ['Título de página', 'font-display font-bold text-4xl', 'Observatorio', 'Cormorant Garamond 700'],
  ['Título de tarjeta', 'font-display font-bold text-[27px] leading-tight', 'Condiciones de fructificación', 'Cormorant Garamond 700'],
  ['Título de bloque y de BigCta', 'font-display text-[24px] font-bold leading-none', 'Observar zona', 'Cormorant Garamond 700'],
  ['Título de hoja (punto, seta)', 'font-display font-bold text-[23px] leading-[1.1]', 'Boletus edulis', 'Cormorant Garamond 700'],
  ['Cifra de score (píldora lg)', 'score-pill score-pill-lg', '78', 'Cormorant Garamond 700'],
  ['Cuerpo', 'text-base', 'Condiciones flojas: las lluvias de hace dos a cinco semanas no bastan para que salgan.', 'DM Sans'],
  ['Texto de interfaz', 'text-sm', 'Ponle nombre y tipo, y etiqueta las setas que encuentras aquí.', 'DM Sans'],
  ['Botón', 'text-sm font-medium', 'Guardar rincón', 'DM Sans 500'],
  ['Apoyo y metadatos', 'text-xs text-cream/70', 'Datos del 1 dic · 247 m · 41,35875, 1,75095', 'DM Sans'],
  ['Nombre científico', 'text-[13px] italic', 'Boletus edulis Bull.', 'DM Sans cursiva'],
  ['Etiqueta de sección', 'text-[11px] uppercase tracking-[1.4px] font-medium', 'Zona observada', 'DM Sans 500, mayúsculas'],
  ['Texto mínimo (leyendas, ejes)', 'text-[11px]', 'Mala · Regular · Buena · Muy buena · Excelente', 'DM Sans'],
]

function TypeRow({ label, cls, sample, family }) {
  const ref = useRef(null)
  const [m, setM] = useState('')
  useLayoutEffect(() => {
    const cs = getComputedStyle(ref.current)
    setM(`${Math.round(parseFloat(cs.fontSize) * 10) / 10} px · ${cs.fontWeight}`)
  }, [])
  return (
    <tr className="border-t border-white/10 align-baseline">
      <td className="py-2.5 pr-4 text-xs text-cream/70 whitespace-nowrap">{label}</td>
      <td className="pr-4 text-cream"><span ref={ref} className={cls}>{sample}</span></td>
      <td className="text-[11px] text-cream/60 whitespace-nowrap">{family}<br />{m}</td>
    </tr>
  )
}

function TypographySection() {
  return (
    <Section n={1} title="Tipografía" intro="Dos familias: Cormorant Garamond (clase font-display) para títulos y cifras, y DM Sans (la de base) para todo lo demás. La raíz es de 18 px, así que 1 rem = 18 px: text-sm son 15,75 px y text-xs 13,5 px. Los tamaños en px de la columna derecha los mide el navegador sobre la propia muestra.">
      <div className="rounded-2xl bg-[var(--surface-stone)] p-4 overflow-x-auto">
        <div className="grid sm:grid-cols-2 gap-6 pb-4">
          <div>
            <p className="font-display font-bold text-[54px] leading-none text-cream">Aa</p>
            <p className="font-display font-bold text-xl text-cream mt-2">Cormorant Garamond</p>
            <p className="text-xs text-cream/60">700 en todos los títulos, cifras de score y nombres de lugar · cursiva para nombres científicos</p>
          </div>
          <div>
            <p className="text-[54px] leading-none text-cream">Aa</p>
            <p className="text-xl text-cream mt-2">DM Sans</p>
            <p className="text-xs text-cream/60">300 · 400 · 500 · 600 — interfaz, cuerpo, botones, etiquetas</p>
          </div>
        </div>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-cream/60 text-xs"><th className="py-1 pr-4 font-medium">Uso</th><th className="pr-4 font-medium">Muestra</th><th className="font-medium">Familia y medida</th></tr></thead>
          <tbody>{TYPE_ROWS.map(([label, cls, sample, family]) => <TypeRow key={label} label={label} cls={cls} sample={sample} family={family} />)}</tbody>
        </table>
      </div>
    </Section>
  )
}

// ── 2. Ramps ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]
const RAMPS = [
  { name: 'stone', es: 'Piedra', anchor: 700, role: 'página, modales, navegación y tarjetas del mapa' },
  { name: 'olive', es: 'Olivo', anchor: 500, role: 'estados activos, botones primarios, hoja de filtros y de la seta; el 150 es esa hoja en claro', extra: [150] },
  { name: 'ground', es: 'Tierra', anchor: 500, role: 'lo tuyo: hoja del punto y rincón guardado; el 75 es el fondo en claro', extra: [75] },
]

const stepsOf = r => [...STEPS, ...(r.extra ?? [])].sort((x, y) => x - y)

function RampSection({ rootRef }) {
  const [hex, setHex] = useState({})
  useLayoutEffect(() => {
    const out = {}
    for (const r of RAMPS) for (const s of stepsOf(r)) {
      const c = resolveColor(rootRef.current, `var(--${r.name}-${s})`)
      if (c) out[`${r.name}-${s}`] = toHex(c)
    }
    setHex(out)
  }, [rootRef])
  return (
    <Section n={2} title="Rampas" intro="Tres familias de 10 pasos (Olivo tiene además el 150 y Tierra el 75), iguales en los dos temas. ★ marca el anclaje medido del tema oscuro; el resto es la primera propuesta (mismo matiz, luminosidad y croma variando) que se afina en T4. Los componentes no usan nunca un paso: usan los tokens de la sección 3.">
      <div className="space-y-4">
        {RAMPS.map(r => (
          <div key={r.name}>
            <p className="text-cream mb-2"><span className="font-display font-bold text-xl">{r.es}</span> <code className="text-xs text-cream/60">--{r.name}-*</code> <span className="text-xs text-cream/60">· {r.role}</span></p>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
              {stepsOf(r).map(s => {
                const h = hex[`${r.name}-${s}`]
                const c = h ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : [0, 0, 0]
                const ink = contrastRatio(c, [255, 255, 255]) > contrastRatio(c, [0, 0, 0]) ? '#fff' : '#000'
                return (
                  <div key={s} className="rounded-lg h-[72px] p-1.5 flex flex-col justify-between text-[11px] leading-tight" style={{ background: `var(--${r.name}-${s})`, color: ink }}>
                    <span className="font-semibold">{s}{s === r.anchor ? ' ★' : ''}</span>
                    <span className="tabular-nums">{h?.toUpperCase()}</span>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}

// ── 2. Semantic tokens by role ───────────────────────────────────────────────────────────────────────────────────────────
const TOKEN_GROUPS = [
  { title: 'Superficies', tokens: ['--color-page', '--surface-stone','--surface-olive', '--surface-ground', '--map-surface', '--surface-featured', '--surface-featured-action', '--modal-surface', '--modal-surface-list', '--table-head', '--color-search-bg'] },
  { title: 'Botones y acciones', tokens: ['--color-bar', '--color-bar-hover', '--nav-active', '--btn-secondary', '--btn-secondary-hover', '--btn-on-card', '--btn-on-card-hover', '--btn-card', '--btn-card-hover', '--btn-card-ink', '--btn-card-outline', '--btn-card-outline-hover', '--btn-round', '--btn-round-hover', '--switch-on', '--switch-off', '--switch-thumb-on', '--switch-thumb-off', '--count-badge-bg', '--count-badge-text', '--tab-dot', '--drag-point', '--timeline-frame', '--timeline-grip'] },
  { title: 'Etiquetas propias del rincón', tokens: ['--ui-pill-bg', '--ui-pill-hover', '--label-tag-bg', '--label-tag-bg-hover', '--label-tag-ground-bg', '--label-tag-ground-bg-hover', '--label-tag-ink'] },
  { title: 'Scores (relleno, tinta, barra y texto)', tokens: SCORE_BANDS.flatMap(b => [`--ui-score-${b.key}-fill`, `--ui-score-${b.key}-fill-sm`, `--ui-score-${b.key}-ink`, `--ui-score-${b.key}-bar`, `--ui-score-${b.key}-text`]) },
  { title: 'Fijos en los dos temas (mapa, ilustración)', tokens: ['--color-white', '--map-ink', '--map-control-bg', '--cta-arrow-bg', '--ink-dark', '--infographic-bg', '--select-option-bg', '--heatmap-very-good', '--heatmap-best', '--color-green-f'] },
  { title: 'Gráficas de la zona observada', tokens: ['--chart-rain', '--chart-air', '--chart-soil', '--chart-soil-dark', '--chart-range-red', '--chart-acc-blue', '--chart-good', '--chart-warn', '--chart-wind', '--chart-wind-line'] },
  { title: 'Estado (positivo, aviso, lluvia, estrella)', tokens: ['--ui-accent-positive', '--ui-accent-positive-subtle', '--color-warning', '--ui-star-text', '--ui-star-bg', '--ui-rain-text', '--ui-rain-bg'] },
  { title: 'Texto y acentos', tokens: ['--color-cream', '--color-muted', '--color-coffee-light', '--table-head-text', '--ui-text-muted', '--ui-nav-active-text', '--ui-accent-positive', '--ui-star-text', '--ui-rain-text'] },
]

function Swatch({ container, name, stamp }) {
  const [c, setC] = useState(null)
  useLayoutEffect(() => { if (container.current) setC(resolveColor(container.current, `var(${name})`)) }, [container, name, stamp])
  return (
    <span className="flex items-center gap-2 min-w-0">
      <span className="shrink-0 w-6 h-6 rounded-md ring-1 ring-white/20" style={{ background: `repeating-conic-gradient(#8884 0% 25%, transparent 0% 50%) 50% / 8px 8px` }}>
        {c && <span className="block w-full h-full rounded-md" style={{ background: `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${c[3] ?? 1})` }} />}
      </span>
      <span className="text-[11px] tabular-nums truncate">{c ? toHex(c).toUpperCase() : '—'}</span>
    </span>
  )
}

function TokenSection({ decl, fixed, darkRef, lightRef }) {
  return (
    <Section n={3} title="Tokens semánticos por rol" intro="Cada token con su valor en dark y en light (calculado por el navegador) y el paso de la rampa al que apunta. «literal» es un valor propio que aún no es un paso (los olivos del light, los tonos de estado: T4).">
      <div className="space-y-5">
        {TOKEN_GROUPS.map(g => (
          <div key={g.title}>
            <Label>{g.title}</Label>
            <div className="rounded-2xl bg-[var(--surface-stone)] p-3 overflow-x-auto">
              <table className="w-full text-xs text-cream">
                <thead><tr className="text-left text-cream/60"><th className="py-1 pr-3 font-medium">Token</th><th className="pr-3 font-medium">Dark</th><th className="pr-3 font-medium">→ paso (dark)</th><th className="pr-3 font-medium">Light</th><th className="font-medium">→ paso (light)</th></tr></thead>
                <tbody>
                  {g.tokens.map(t => {
                    const d = traceToken(t, 'dark', decl)
                    const l = traceToken(t, 'light', decl)
                    const show = x => x.ends ?? <span className="text-cream/50">literal</span>
                    return (
                      <tr key={t} className="border-t border-white/10">
                        <td className="py-1.5 pr-3 font-mono whitespace-nowrap">{t}</td>
                        <td className="pr-3"><Swatch container={darkRef} name={t} stamp={0} /></td>
                        <td className="pr-3 whitespace-nowrap">{show(d)}</td>
                        <td className="pr-3"><Swatch container={lightRef} name={t} stamp={Object.keys(fixed).length} /></td>
                        <td className="whitespace-nowrap">{show(l)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        <div>
          <Label>Tokens derivados que el contenedor light redeclara</Label>
          <p className="text-xs text-cream/70 max-w-3xl mb-2">
            Estos tokens se escriben con <code>var()</code> o <code>color-mix()</code> en <code>:root</code> y el bloque light no los redeclara. En una página light real se resuelven con los valores light; dentro de un contenedor <code>data-theme="light"</code> sobre una página dark heredarían el valor dark. La página los redeclara en sus contenedores light para que se vean bien ({Object.keys(fixed).length}):
          </p>
          <p className="text-[11px] font-mono text-cream/70 leading-relaxed">{Object.keys(fixed).join('  ')}</p>
        </div>
      </div>
    </Section>
  )
}

// ── 3. Observatory components ────────────────────────────────────────────────────────────────────────────────────────────
function Stateful({ initial, children }) {
  const [v, setV] = useState(initial)
  return children(v, setV)
}

const TEMP_SCALE = { colors: Array.from({ length: 11 }, (_, i) => `var(--meteo-temp-${i + 1})`), min: -10, max: 40, unit: '°C' }
const BAND_SCALE = { colors: LEGEND_BANDS.map(b => b.hex), stepped: true }

function Surface({ kind, label, children }) {
  // What the map paints for each family in each theme: stone = --map-surface (cream in light), olive = the species' sheet (TINT: the olive in
  // dark, the green at 38 % over the map surface in light), ground = --surface-ground (the earth over the map surface in light)
  const bg = { stone: 'var(--map-surface)', olive: null, ground: 'var(--surface-ground)' }[kind]
  return (
    <div>
      <Label>{label}</Label>
      <div className={`rounded-2xl p-4 space-y-3 text-cream ${kind === 'olive' ? TINT : ''}`} style={bg ? { background: bg } : undefined}>{children}</div>
    </div>
  )
}

function SecondaryButtons() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn-secondary px-3 text-sm font-medium">.btn-secondary</button>
      <button type="button" className="btn-card px-3 min-h-[44px] rounded-lg text-sm font-medium">.btn-card</button>
      <button type="button" className="btn-card-outline px-3 min-h-[44px] rounded-lg text-sm font-medium">.btn-card-outline</button>
      <RoundArrow label="Anterior" back />
      <RoundArrow label="Siguiente" />
    </div>
  )
}

function ObservatoryComponents() {
  const { t } = useApp()
  return (
    <div className="space-y-5">
      <Surface kind="stone" label="Superficie piedra · navegación del mapa, BigCta, controles">
        <BigCta title={t.obsPointObserveShort} subtitle={t.obsCtaObserveSub} onClick={NOOP} scenes={OBSERVE_SCENES} />
        <SecondaryButtons />
        <input readOnly placeholder="Campo .field-veil" className="field-veil w-full px-3 text-sm placeholder:text-cream/50 outline-none" />
        <ObsSelect value="a" onChange={NOOP}><option value="a">ObsSelect</option><option value="b">Otra opción</option></ObsSelect>
      </Surface>

      <div>
        <Label>Pestañas y paneles de navegación (TabRail, NavPanel, interruptor, casillas, leyendas)</Label>
        <div className="flex flex-wrap items-start gap-4">
          <Stateful initial={{ openTab: 'zones', on: { data: true, zones: true, habitat: false } }}>
            {(v, set) => <TabRail openTab={v.openTab} on={v.on} panelId="ds-panel" onToggle={id => set({ ...v, openTab: v.openTab === id ? null : id, on: { ...v.on, [id]: true } })} />}
          </Stateful>
          <div className="flex-1 min-w-[240px] space-y-3">
            <Stateful initial={true}>
              {(on, setOn) => (
                <NavPanel id="ds-panel" title="Zonas" on={on} onSwitch={setOn}>
                  <div className="space-y-1">
                    <Stateful initial={true}>{(c, setC) => <NavCheckbox checked={c} onChange={setC} label="Mis rincones" />}</Stateful>
                    <Stateful initial={false}>{(c, setC) => <NavCheckbox checked={c} onChange={setC} label="Zonas de interés" />}</Stateful>
                    <NavCheckbox checked={false} onChange={NOOP} label="Próximamente" disabled />
                  </div>
                </NavPanel>
              )}
            </Stateful>
            <NavPanel id="ds-panel-2" title="Meteo" on onSwitch={NOOP}>
              <LayerLegend scale={BAND_SCALE} lowLabel="Poco propicio" highLabel="Muy propicio" />
              <LayerLegend scale={TEMP_SCALE} className="mt-4" />
            </NavPanel>
          </div>
        </div>
      </div>

      <div>
        <Label>Scores · ScorePill en las cinco bandas y tres tamaños</Label>
        <div className="space-y-2">
          {['sm', 'md', 'lg'].map(size => (
            <div key={size} className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] w-6 opacity-60">{size}</span>
              {[92, 77, 62, 41, 12].map(s => <ScorePill key={s} score={s} size={size} />)}
            </div>
          ))}
        </div>
      </div>

      <NoClicks>
        <Surface kind="olive" label="Superficie olivo · hoja de la seta (SpeciesCardBody, ejemplo)">
          <SpeciesCardBody row={SAMPLE_ROW} species={SAMPLE_SPECIES} lens="conditions" onClear={NOOP} removeLabel="Quitar" onView={NOOP} />
        </Surface>
      </NoClicks>

      <NoClicks>
        <div>
          <Label>Superficie tierra · hoja del punto (PointPanel, con datos de ejemplo)</Label>
          <PointPanel point={SAMPLE_POINT} saved={NO_CORNERS} onObserve={NOOP} onClose={NOOP} layerValue={{ score: 78, count: 1 }} elevationM={1000} sample={SAMPLE_ANSWER} />
        </div>
      </NoClicks>

      <NoClicks>
        <div>
          <Label>Rincón guardado · zona observada (.surface-featured + CornerBrief, sin margen propio)</Label>
          <div className={CARD}><CornerBrief corner={SAMPLE_CORNER} onOpen={NOOP} /></div>
          {/* No photo: the forest's header stands in (the observed zone's card) */}
          <div className={CARD}><CornerBrief corner={{ ...SAMPLE_CORNER, name: 'Entre Arbúcies y Espinelves' }} forest={{ encinar: 0.58, castanar: 0.13 }} onOpen={NOOP} /></div>
        </div>
      </NoClicks>

      <Surface kind="ground" label="Rincón guardado · hoja del punto (.surface-nested + CornerBrief compacto) y BigCta">
        <NoClicks>
          <div className="surface-nested rounded-2xl overflow-hidden"><CornerBrief compact corner={SAMPLE_CORNER} onOpen={NOOP} /></div>
          {/* No photo: the drawing of the forest around the point stands in for the header */}
          <div className="surface-nested rounded-2xl overflow-hidden"><CornerBrief compact corner={{ ...SAMPLE_CORNER, name: "Artiga de Lin (Val d'Aran)", notes: '' }} forest={{ hayedo: 0.45, caducifolio_otro: 0.11 }} openLabel="Ver punto de interés" onOpen={NOOP} /></div>
          <div className="surface-nested rounded-2xl overflow-hidden"><CornerBrief compact corner={{ ...SAMPLE_CORNER, name: 'Pinar de la Tosa', notes: '' }} forest={{ pinar_silvestre: 0.6 }} onOpen={NOOP} /></div>
        </NoClicks>
        <BigCta title="Ver ficha" subtitle="La ficha completa de la seta" onClick={NOOP} scenes={FICHA_SCENES} />
        <BigCta title={t.obsSaveZoneButton} subtitle={t.obsCtaSaveSub} onClick={NOOP} scenes={SAVE_SCENES} />
      </Surface>
    </div>
  )
}

// ── 4. Rest of the app ───────────────────────────────────────────────────────────────────────────────────────────────────
function RestComponents() {
  return (
    <div className="space-y-5">
      <div>
        <Label>Botones de páginas y de modales</Label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={BTN_PRIMARY}>Primario</button>
          <button type="button" className={BTN_SECONDARY}>Secundario</button>
          <button type="button" className="btn-secondary px-3 text-sm">btn-secondary</button>
        </div>
      </div>
      <div>
        <Label>Pestañas (Tabs): selector y subrayadas (variant="underline")</Label>
        <Stateful initial="a">
          {(v, set) => (
            <div className="space-y-3">
              <Tabs selected={v} onChange={set} options={[{ id: 'a', label: 'Zonas' }, { id: 'b', label: 'Especies' }, { id: 'c', label: 'Rincones' }]} />
              <Tabs variant="underline" selected={v} onChange={set} options={[{ id: 'a', label: 'Siguiendo' }, { id: 'b', label: 'Mis rincones' }, { id: 'c', label: 'Avisos' }]} />
            </div>
          )}
        </Stateful>
      </div>
      <div>
        <Label>Filtros: opción (.filter-chip, sin elegir y elegida) y filtro activo</Label>
        <Stateful initial="a">
          {(v, set) => (
            <div className="flex flex-wrap gap-2">
              {[['a', 'Excelente'], ['b', 'Comestible'], ['c', 'Precaución']].map(([id, label]) => (
                <button key={id} type="button" aria-pressed={v === id} onClick={() => set(id)} className={`filter-chip ${v === id ? 'bg-bar text-white' : ''}`}>{label}</button>
              ))}
              <ActiveFilterChip label="Filtro activo" onRemove={NOOP} />
            </div>
          )}
        </Stateful>
      </div>
      <div>
        <Label>Comestibilidad</Label>
        <div className="flex flex-wrap items-center gap-2">
          {['excelente', 'comestible', 'precaucion', 'no_comestible', 'toxico', 'mortal'].map(e => <EdibilityTag key={e} edibility={e} showDot />)}
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-2">
          {['excelente', 'comestible', 'precaucion', 'no_comestible', 'toxico', 'mortal'].map(e => <EdibilityTag key={e} edibility={e} variant="onImage" />)}
        </div>
      </div>
      <div>
        <Label>Tarjeta de vidrio y modal</Label>
        <div className="glass rounded-2xl p-4 text-sm mb-3">.glass · tarjeta de las páginas</div>
        <div className="rounded-2xl p-5 text-sm" style={MODAL.surface}>
          <p className="font-display font-bold text-xl mb-1">Modal</p>
          <p className="text-cream/80">MODAL.surface: <code>--modal-surface</code>, sombra <code>--modal-shadow</code>.</p>
        </div>
      </div>
    </div>
  )
}

// ── 5. Contrast table ────────────────────────────────────────────────────────────────────────────────────────────────────
// layers: bottom first; [dark, light]. `large`: ≥ 24 px (or 18.66 px bold), target 3:1 instead of 4.5:1.
const T = 'var(--color-cream)'
const FEATURED = ['var(--surface-featured)']
const OLIVE_LIGHT = ['var(--surface-olive)']
const PAIRS = [
  { group: 'Texto sobre las superficies', rows: [
    ['Crema sobre piedra (paneles del mapa)', T, ['var(--map-surface)']],
    ['Crema sobre olivo (hoja de la seta, filtros)', T, ['var(--surface-olive)'], OLIVE_LIGHT],
    ['Crema sobre tierra (hoja del punto)', T, ['var(--surface-ground)'], ['var(--surface-ground)']],
    ['Crema sobre la tarjeta destacada (rincón guardado)', T, ['var(--color-page)', ...FEATURED]],
    ['Crema sobre el modal', T, ['var(--modal-surface)']],
    ['Crema al 50 % (--ui-text-muted) sobre piedra', 'var(--ui-text-muted)', ['var(--map-surface)']],
    ['Texto atenuado (--color-muted) sobre piedra', 'var(--color-muted)', ['var(--map-surface)']],
    ['Dorado (--color-coffee-light) sobre piedra', 'var(--color-coffee-light)', ['var(--map-surface)']],
    ['Dorado (--color-coffee-light) sobre tierra', 'var(--color-coffee-light)', ['var(--surface-ground)'], ['var(--surface-ground)']],
  ] },
  { group: 'Botones', rows: [
    ['Blanco sobre la pestaña activa (--nav-active)', '#ffffff', ['var(--nav-active)']],
    ['Blanco sobre el botón primario (bg-bar)', '#ffffff', ['var(--color-bar)']],
    ['Blanco sobre el botón primario, hover', '#ffffff', ['var(--color-bar-hover)']],
    ['Blanco del .btn-card sobre tierra', 'var(--btn-card-ink)', ['var(--surface-ground)', 'var(--btn-card)'], ['var(--surface-ground)', 'var(--btn-card)']],
    ['Blanco del .btn-card sobre olivo', 'var(--btn-card-ink)', ['var(--surface-olive)', 'var(--btn-card)'], [...OLIVE_LIGHT, 'var(--btn-card)']],
    ['Blanco del .btn-card sobre piedra', 'var(--btn-card-ink)', ['var(--map-surface)', 'var(--btn-card)']],
    ['Crema del .btn-card-outline sobre tierra', T, ['var(--surface-ground)'], ['var(--surface-ground)']],
    ['Crema del .btn-secondary sobre tierra', T, ['var(--surface-ground)', 'var(--btn-secondary)'], ['var(--surface-ground)', 'var(--btn-secondary)']],
    ['Crema del .btn-secondary sobre olivo', T, ['var(--surface-olive)', 'var(--btn-secondary)'], [...OLIVE_LIGHT, 'var(--btn-secondary)']],
    ['Blanco sobre la acción de la tarjeta destacada', '#ffffff', ['var(--surface-featured-action)']],
    ['Cabecera de la tabla de datos', 'var(--table-head-text)', ['var(--modal-surface)', 'var(--table-head)']],
    ['Texto del contador «Ver listado»', 'var(--count-badge-text)', ['var(--count-badge-bg)']],
    ['Etiqueta propia del rincón sobre piedra', 'var(--label-tag-ink)', ['var(--surface-stone)', 'var(--label-tag-bg)'], ['var(--surface-stone)', 'var(--label-tag-bg)']],
    ['Etiqueta propia del rincón sobre tierra', 'var(--label-tag-ink)', ['var(--surface-ground)', 'var(--label-tag-ground-bg)'], ['var(--surface-ground)', 'var(--label-tag-ground-bg)']],
    ['Título de BigCta (24 px) sobre piedra', '#ffffff', ['var(--surface-stone)'], null, true],
    ['Subtítulo de BigCta (12 px, 85 %) sobre piedra', 'rgba(255, 255, 255, 0.85)', ['var(--surface-stone)']],
  ] },
  { group: 'Scores', rows: [
    ...SCORE_BANDS.map(b => [`Tinta de «${b.key}» sobre su relleno (píldora, ≥ 24 px)`, `var(--ui-score-${b.key}-ink)`, [`var(--ui-score-${b.key}-fill)`], null, true]),
    ...SCORE_BANDS.map(b => [`Tinta de «${b.key}» sobre su relleno pequeño (píldora sm, 12 px)`, `var(--ui-score-${b.key}-ink)`, [`var(--ui-score-${b.key}-fill-sm)`]]),
    ...SCORE_BANDS.map(b => [`Nombre de la banda «${b.key}» sobre piedra (gráfica)`, `var(--ui-score-${b.key}-text)`, ['var(--map-surface)']]),
  ] },
  { group: 'Comestibilidad (sobre la página)', rows: ['excelente', 'comestible', 'precaucion', 'neutral', 'toxico', 'mortal'].map(k => [`Texto de «${k}» (crema sobre su tinte)`, 'var(--ui-edib-ink)', ['var(--color-page)', `var(--ui-edib-${k}-bg)`]]) },
]

function ratioCells(container, fg, layers) {
  const page = resolveColor(container, 'var(--color-page)') ?? [0, 0, 0, 1]
  const bg = flatten(container, layers, page)
  const f = resolveColor(container, fg)
  if (!f || !bg) return null
  const fgOver = over(f, bg)
  return { ratio: contrastRatio(fgOver, bg), fg: toHex(fgOver), bg: toHex(bg) }
}

function ContrastTable({ darkRef, lightRef, ready }) {
  const rows = useMemo(() => {
    if (!ready) return []
    return PAIRS.map(g => ({
      group: g.group,
      rows: g.rows.map(([label, fg, dark, light, large]) => ({
        label, large: Boolean(large),
        dark: ratioCells(darkRef.current, fg, dark),
        light: ratioCells(lightRef.current, fg, light ?? dark),
      })),
    }))
  }, [ready, darkRef, lightRef])
  let fails = 0
  const cell = (c, large) => {
    if (!c) return <td className="px-2 text-cream/50">—</td>
    const min = large ? 3 : 4.5
    const bad = c.ratio < min
    if (bad) fails += 1
    return (
      <td className={`px-2 tabular-nums whitespace-nowrap ${bad ? 'text-red-400 font-semibold' : ''}`}>
        <span className="inline-block w-3 h-3 rounded-sm align-middle mr-1 ring-1 ring-white/30" style={{ background: c.bg }} />
        {c.ratio.toFixed(2)}:1{bad ? ' ✗' : ''}
      </td>
    )
  }
  const body = rows.map(g => (
    <tbody key={g.group}>
      <tr><th colSpan={4} className="text-left pt-4 pb-1 font-display text-lg font-bold">{g.group}</th></tr>
      {g.rows.map(r => (
        <tr key={r.label} className="border-t border-white/10">
          <td className="py-1.5 pr-3">{r.label}</td>
          <td className="px-2 text-cream/60 whitespace-nowrap">{r.large ? '3:1' : '4,5:1'}</td>
          {cell(r.dark, r.large)}
          {cell(r.light, r.large)}
        </tr>
      ))}
    </tbody>
  ))
  return (
    <Section n={6} title="Contraste" intro="Cada par texto/superficie que usa la app, calculado en vivo con los valores que el navegador resuelve en cada tema (capas translúcidas compuestas sobre su superficie). En rojo, los que no llegan: 4,5:1 para texto normal, 3:1 para texto grande (≥ 24 px). Son los pares que ya existen: la página no los cambia.">
      <div className="rounded-2xl bg-[var(--surface-stone)] p-4 overflow-x-auto text-sm text-cream">
        <table className="w-full">
          <thead><tr className="text-left text-cream/60 text-xs"><th className="font-medium">Par</th><th className="px-2 font-medium">Objetivo</th><th className="px-2 font-medium">Dark</th><th className="px-2 font-medium">Light</th></tr></thead>
          {body}
        </table>
        {ready && <p className="text-xs text-cream/70 mt-4">{fails === 0 ? 'Todos los pares cumplen.' : `${fails} par${fails === 1 ? '' : 'es'} por debajo del objetivo (rojo).`}</p>}
      </div>
    </Section>
  )
}

// ── Page ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export default function AdminDesignSystem() {
  const { themeMode, setThemeMode } = useApp()
  // Both themes are shown at once, so the page itself has to be dark; the user's choice comes back on leaving
  const previous = useRef(themeMode)
  useEffect(() => {
    const keep = previous.current
    if (keep !== 'dark') setThemeMode('dark')
    return () => { if (keep !== 'dark') setThemeMode(keep) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const [decl, setDecl] = useState({ root: {}, light: {} })
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => { setDecl(readDeclarations()) }, [])
  const fixed = useMemo(() => derivedForLight(decl), [decl])

  // The contrast and the token tables measure inside the dark and the light containers of the first pair of section 3
  const darkRef = useRef(null)
  const lightRef = useRef(null)
  useEffect(() => { const id = requestAnimationFrame(() => setReady(true)); return () => cancelAnimationFrame(id) }, [])

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-12">
      <header>
        <h1 className="font-display text-4xl text-cream">Sistema de diseño</h1>
        <p className="text-sm text-cream/70 mt-1 max-w-3xl">
          La paleta, los tokens y los componentes reales del Observatorio en dark y light a la vez. Solo refleja lo que hay en <code>src/styles/tokens.css</code>: no cambia ningún color. La página fuerza el tema oscuro mientras está abierta (el light va en su propio contenedor) y devuelve tu elección al salir.
        </p>
        {/* Hidden containers the tables measure in: one per theme, with the derived tokens redeclared for light */}
        <div aria-hidden="true" className="hidden">
          <div ref={darkRef} data-theme="dark" />
          <div ref={lightRef} data-theme="light" style={fixed} />
        </div>
      </header>

      <TypographySection />
      <RampSection rootRef={darkRef} />
      <TokenSection decl={decl} fixed={fixed} darkRef={darkRef} lightRef={lightRef} />
      <Section n={4} title="Componentes del Observatorio" intro="Los componentes reales, no copias, sobre la superficie que les toca: piedra (navegación), olivo (filtros y hoja de la seta) y tierra (lo tuyo). La hoja del punto y la de la seta llevan datos de ejemplo y sus clics están parados: la página no pregunta nada al servidor. Pendientes de añadir: la zona observada (cabecera, barra de días, gráfica) y la hoja de filtros.">
        <Pair lightFix={fixed}><ObservatoryComponents /></Pair>
      </Section>
      <Section n={5} title="Componentes del resto de la app" intro="Botones de páginas y modales, pestañas, píldoras de filtro, comestibilidad, tarjeta de vidrio y modal.">
        <Pair lightFix={fixed}><RestComponents /></Pair>
      </Section>
      <ContrastTable darkRef={darkRef} lightRef={lightRef} ready={ready} />
    </div>
  )
}
