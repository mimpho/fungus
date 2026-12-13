// Colour literals left here are commented exceptions of the colour tokens (T5): black or white at an alpha (shadows, scrims, hairlines), the same in both themes.
import { useState, useMemo, useEffect, useRef } from 'react'
import { useApp } from '../../contexts/AppContext'
import { mockFamilies } from '../../data/families' // MOCK PERMANENTE — sin endpoint de familias planificado (v4.5)
import { IC, EdibilityTag, SpeciesImg, getScoreColor, TaxonomyBlock, ConfusionesBlock, resolveUrl } from '../../lib/helpers'
import { useZones } from '../../hooks/useZones'
import { useSpecies } from '../../hooks/useSpecies'
import { fetchSpeciesDetail } from '../../services/apiService'
import { MODAL, MONTHS } from '../../lib/constants'
import { LeafletMap } from '../map/LeafletMap'

// ─────────────────────────────────────────────────────────────────────────────
// GallerySection — muestra la galería de fotos de una especie.
// Layout dinámico según el número de fotos:
//   1 foto  → imagen a ancho completo
//   2 fotos → 50/50 (2 columnas desktop, 2 filas mobile)
//   3 fotos → principal grande (izquierda, 3/4) + 2 pequeñas apiladas (derecha, 1/4)
//   4 fotos → cuadrícula 2×2
//   5+ fotos → cuadrícula 2×2 con "+N" en la última celda (click abre lightbox)
// Si todas las imágenes fallan (404) → sección oculta.
// ─────────────────────────────────────────────────────────────────────────────
function GallerySection({ species, onOpenLightbox }) {
  const { t } = useApp()
  const mainPhoto = species.photo?.url
    ? { url: species.photo.largeUrl || species.photo.url, caption: species.scientificName }
    : null
  const extraPhotos = species.photos || []
  // Dedup by URL: guards against DB state where extra_data.photos accidentally includes the main URL
  const allPhotos = [...(mainPhoto ? [mainPhoto] : []), ...extraPhotos]
    .filter((p, i, arr) => arr.findIndex(q => q.url === p.url) === i)
  const total = allPhotos.length

  const [errored, setErrored] = useState(0)
  const onErr = () => setErrored(n => n + 1)

  // Nada que mostrar, o todas las imágenes han fallado
  if (total === 0 || errored >= total) return null

  // ── Shared sub-components ──────────────────────────────────────────────────

  const ZoomOverlay = () => (
    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all flex items-center justify-center">
      <svg className="w-7 h-7 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-lg" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
      </svg>
    </div>
  )

  const Caption = ({ text }) => text ? (
    <div className="absolute bottom-0 left-0 right-0 px-2 py-1 text-[9px] text-white/80 truncate rounded-b-lg opacity-0 group-hover:opacity-100 transition-opacity"
      style={{ background: 'linear-gradient(transparent, rgba(0,0,0,0.7))' }}>
      {text}
    </div>
  ) : null

  function PhotoCell({ photo, index, className = '', style = {} }) {
    return (
      <div className={`gallery-thumb group relative overflow-hidden rounded-lg cursor-pointer ${className}`}
        style={style}
        onClick={() => onOpenLightbox(allPhotos, index)}>
        <img src={resolveUrl(photo.url)} alt={photo.caption || species.scientificName}
          className="w-full h-full object-cover" onError={onErr} />
        <ZoomOverlay />
        <Caption text={photo.caption} />
      </div>
    )
  }

  // ── Layout templates ───────────────────────────────────────────────────────

  let grid = null

  if (total === 1) {
    // Full width, 16:9
    grid = (
      <PhotoCell photo={allPhotos[0]} index={0} style={{ aspectRatio: '16/9' }} />
    )
  } else if (total === 2) {
    // Two equal halves — single column on mobile, two columns on sm+
    grid = (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {allPhotos.map((photo, i) => (
          <PhotoCell key={i} photo={photo} index={i} style={{ aspectRatio: '4/3' }} />
        ))}
      </div>
    )
  } else if (total === 3) {
    // Classic 3: large main (left, 3/4 width) + 2 small stacked (right, 1/4)
    grid = (
      <div className="grid grid-cols-2 sm:grid-cols-4 sm:grid-rows-2 w-full sm:aspect-[2/1] sm:overflow-hidden gap-2">
        <PhotoCell photo={allPhotos[0]} index={0}
          className="col-span-2 sm:col-span-3 sm:row-span-2"
          style={{ minHeight: 0 }} />
        {allPhotos.slice(1).map((photo, i) => (
          <PhotoCell key={i + 1} photo={photo} index={i + 1}
            className="col-span-1 row-span-1"
            style={{ minHeight: 0 }} />
        ))}
      </div>
    )
  } else if (total === 4) {
    // 2×2 equal grid
    grid = (
      <div className="grid grid-cols-2 gap-2">
        {allPhotos.map((photo, i) => (
          <PhotoCell key={i} photo={photo} index={i} style={{ aspectRatio: '4/3' }} />
        ))}
      </div>
    )
  } else {
    // 5+: 2×2 with "+N more" overlay on the 4th cell
    const remaining = total - 4 // photos hidden behind overlay
    grid = (
      <div className="grid grid-cols-2 gap-2">
        {allPhotos.slice(0, 3).map((photo, i) => (
          <PhotoCell key={i} photo={photo} index={i} style={{ aspectRatio: '4/3' }} />
        ))}
        {/* 4th cell: photo + "+N" overlay */}
        <div className="gallery-thumb group relative overflow-hidden rounded-lg cursor-pointer"
          style={{ aspectRatio: '4/3' }}
          onClick={() => onOpenLightbox(allPhotos, 3)}>
          <img src={resolveUrl(allPhotos[3].url)} alt={allPhotos[3].caption || ''}
            className="w-full h-full object-cover" onError={onErr} />
          <div className="absolute inset-0 bg-black/55 group-hover:bg-black/65 transition-all flex items-center justify-center">
            <span className="text-white text-2xl font-bold drop-shadow-lg">+{remaining}</span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <section>
      <h3 className="text-sm font-semibold uppercase tracking-widest text-muted mb-3">
        📷 {t.galeria} ({total} {total === 1 ? t.galeria_foto : t.galeria_fotos})
      </h3>
      {grid}
      <p className="text-cream/30 text-[11px] mt-2 text-center">
        {t.hazClicImagen}
      </p>
    </section>
  )
}

export function SpeciesModal({ species, onClose }) {
  const { t, lang, favoriteSpecies, toggleFavorite, setSelectedFamily, setSelectedSpecies, setSelectedZone, setLightbox, lightbox } = useApp()
  const isFav = favoriteSpecies.some(f => f.id === species.id)
  const family = mockFamilies[species.family]
  const [scrolled, setScrolled] = useState(false)
  const modalRef = useRef(null)
  const heroRef = useRef(null)

  // Detalle enriquecido cargado de forma lazy (cap, stem, photos…)
  // Mientras carga, usamos el species del prop (que tiene los campos básicos)
  const [detail, setDetail] = useState(species)
  const [detailLoading, setDetailLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setDetail(species)
    setDetailLoading(true)
    fetchSpeciesDetail(species.id, lang)
      .then(full => { if (!cancelled) { setDetail(full); setDetailLoading(false) } })
      .catch(() => { if (!cancelled) setDetailLoading(false) }) // fallback: usar lo que hay
    return () => { cancelled = true }
  }, [species.id, lang])  // eslint-disable-line react-hooks/exhaustive-deps

  // Hooks de datos
  const { zones } = useZones()
  const { species: allSpecies } = useSpecies()

  // Referencia estable a onClose para usarla en el listener de teclado
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose }, [onClose])

  const compatZones = useMemo(() => {
    if (detail.distributionZones?.length > 0) {
      return zones.filter(z => detail.distributionZones.includes(z.id))
    }
    return zones.filter(z => detail.forestTypes?.includes(z.forestType))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail.id, zones])


  // ESC cierra el modal — desactivado mientras el lightbox esté abierto
  // (el lightbox tiene su propio listener; si ambos estuvieran activos
  //  el ESC cerraría el lightbox Y el modal al mismo tiempo)
  useEffect(() => {
    if (lightbox) return  // el lightbox se ocupa del ESC
    const onKey = (e) => { if (e.key === 'Escape') onCloseRef.current() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [lightbox])  // se registra/desregistra cuando cambia el estado del lightbox

  useEffect(() => {
    if (modalRef.current) modalRef.current.scrollTop = 0
    setScrolled(false)
  }, [species.id])

  const handleOpenLightbox = (photos, index) => {
    setLightbox({ photos, index })
  }

  // All photos for the hero click (same list GallerySection uses)
  const heroPhotos = [
    ...(detail.photo?.url ? [{ url: detail.photo.largeUrl || detail.photo.url, caption: detail.scientificName }] : []),
    ...(detail.photos || []),
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-start justify-center modal-outer"
      style={{ background: MODAL.overlay, backdropFilter: 'blur(8px)', overflowY: 'auto' }} onClick={onClose}>
      <div
        ref={modalRef}
        onScroll={() => setScrolled((modalRef.current?.scrollTop ?? 0) > (heroRef.current?.offsetHeight ?? 224) * 0.85)}
        className="sm:my-8 rounded-2xl max-w-4xl w-full anim-scale modal-inner"
        style={MODAL.surface}
        onClick={e => e.stopPropagation()}>

        {/* Mini-barra sticky */}
        <div className={`glass-olive sticky top-0 z-20 flex items-center gap-3 px-4 overflow-hidden transition-all duration-200 sm:rounded-t-2xl ${scrolled ? 'max-h-20 py-3 opacity-100' : 'max-h-0 py-0 opacity-0 pointer-events-none'}`}
          style={{ borderBottom: scrolled ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
          <div className="flex-1 min-w-0">
            <p className="font-display text-xl font-bold text-cream truncate">{detail.scientificName}</p>
            <p className="text-muted/80 text-xs truncate">{detail.commonNames?.[0]}</p>
          </div>
          <div className="flex gap-1.5 shrink-0">
            <button onClick={() => toggleFavorite(species)}
              className={`p-2 rounded-lg transition-all ${isFav ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30' : 'text-cream/50 hover:text-red-400 hover:[background-color:var(--ui-surface-hover)]'}`}>
              {IC.heart(isFav)}
            </button>
            <button onClick={(e) => { e.stopPropagation(); onClose() }} className="p-2 rounded-lg text-cream/50 hover:text-cream hover:[background-color:var(--ui-surface-hover)] transition-all">{IC.close}</button>
          </div>
        </div>

        {/* Hero foto */}
        <div
          ref={heroRef}
          className={`relative min-h-[50vh] aspect-video w-full overflow-hidden rounded-b-2xl sm:rounded-2xl modal-header group ${heroPhotos.length > 0 ? 'cursor-zoom-in' : ''}`}
          onClick={heroPhotos.length > 0 ? (e) => { e.stopPropagation(); handleOpenLightbox(heroPhotos, 0) } : undefined}
        >
          {/* Fade-in once the full detail is loaded — avoids the stale-photo flash
              caused by setDetail(species) using the partial list-cache entry.      */}
          <div className={`absolute inset-0 transition-opacity duration-500 ${detailLoading ? 'opacity-0' : 'opacity-[0.85] [[data-theme=light]_&]:opacity-100'}`}>
            <SpeciesImg localSrc={detail.photo?.largeUrl || detail.photo?.url} scientificName={detail.scientificName} className="w-full h-full transition-transform duration-300 group-hover:scale-[1.02]" objectFit="cover" objectPosition="top" />
          </div>
          {/* Light theme: a shade at the foot so the name reads over a pale photo (dark already dims the whole photo) */}
          <div aria-hidden="true" className="hidden [[data-theme=light]_&]:block absolute inset-x-0 bottom-0 h-1/2 pointer-events-none" style={{ background: 'linear-gradient(transparent, rgba(0,0,0,0.65))' }} />
          {heroPhotos.length > 0 && (
            <div className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-black/40 rounded-lg px-2 py-1 flex items-center gap-1.5 text-white/80 text-xs pointer-events-none">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" /></svg>
              {heroPhotos.length > 1 ? `${heroPhotos.length} fotos` : ''}
            </div>
          )}
          <div className="absolute bottom-4 left-6 right-6 hero-on-image">
            <h2 className="font-display text-4xl font-semibold text-cream drop-shadow-lg">{detail.scientificName}</h2>
            <p className="text-muted text-sm mt-1">{detail.family} · {detail.commonNames?.[0]}</p>
          </div>
          <div className="absolute top-4 right-4 flex gap-2">
            <button onClick={(e) => { e.stopPropagation(); toggleFavorite(species) }}
              className={`p-2 rounded-lg transition-all bg-black/40 ${isFav ? 'text-red-400' : 'text-white/50 hover:text-red-400'}`}>
              {IC.heart(isFav)}
            </button>
            <button onClick={(e) => { e.stopPropagation(); onClose() }} className="p-2 rounded-lg bg-black/40 text-white/80 hover:text-white transition-all">{IC.close}</button>
          </div>
        </div>

        <div className="px-4 py-6 sm:px-6 space-y-8" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
          {/* Comestibilidad + familia */}
          <div className="flex flex-wrap gap-3 items-center">
            <EdibilityTag edibility={detail.edibility} variant="glass" showDot={true} className="px-4 py-2 rounded-xl text-sm font-semibold" />
            {family && (
              <button onClick={() => {
                // Mismo patrón que abrir modal de zona desde aquí:
                // dejar que ModalRenderer navegue a /familia/:slug
                // sin alterar el historial previo → ESC/Back vuelve a esta seta
                setSelectedSpecies(null)
                setSelectedFamily(family)
              }}
                className="btn-secondary px-4 py-2 text-sm hover:text-coffee-light transition-colors">
                🔬 {t.ver_familia}: {detail.family}
              </button>
            )}
          </div>

          {detail.edibility === 'mortal' && (
            <div className="flex items-start gap-3 p-4 rounded-xl border-2 border-red-500/40 bg-red-500/10">
              {IC.warning}
              <div>
                <div className="font-bold text-red-400 mb-1">{t.especieMortalTitle}</div>
                <p className="text-red-300/80 text-sm">{t.especieMortalDesc}</p>
              </div>
            </div>
          )}

          {/* Nombres comunes + Taxonomía */}
          {detail.commonNames?.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold uppercase tracking-widest text-muted mb-3">{t.tambienConocida}</h3>
              <div className="flex flex-wrap gap-2">
                {detail.commonNames.map((n, i) => (
                  <span key={i} className="px-3 py-1 rounded-full bg-bar/15 text-coffee-light text-sm [[data-theme=light]_&]:bg-[var(--btn-secondary)] [[data-theme=light]_&]:text-cream/80">{n}</span>
                ))}
              </div>
              <TaxonomyBlock species={detail} />
            </section>
          )}

          {/* Descripción */}
          {detail.description && (
            <section>
              <h3 className="text-sm font-semibold uppercase tracking-widest text-muted mb-3">{t.descripcion}</h3>
              <p className="text-cream/70 text-sm leading-relaxed">{detail.description}</p>
            </section>
          )}

          {/* Hábitat + altitud */}
          <section>
            <h3 className="text-sm font-semibold uppercase tracking-widest text-muted mb-3">{t.habitat}</h3>
            <div className="flex flex-wrap gap-2 mb-3">
              {detail.forestTypes?.map((b, i) => (
                <span key={i} className="px-3 py-1 rounded-full bg-green-f/15 text-green-f text-sm">🌲 {b}</span>
              ))}
            </div>
            {detail.elevationMin != null && (
              <div className="text-xs text-cream/50">⛰️ {t.altitudLabel} {detail.elevationMin}–{detail.elevationMax}m s.n.m.</div>
            )}
          </section>

          {/* Fructificación */}
          <section>
            <h3 className="text-sm font-semibold uppercase tracking-widest text-muted mb-3">{t.fructificacion}</h3>
            <div className="grid grid-cols-12 gap-1.5">
              {MONTHS.map((m, i) => (
                <div key={i} className={`text-center py-2 rounded-lg text-[10px] font-medium ${detail.fruitingMonths?.includes(i + 1) ? 'bg-accent-positive-subtle text-accent-positive' : 'calendar-inactive'}`}>{m}</div>
              ))}
            </div>
          </section>

          {/* Galería de fotos */}
          <GallerySection species={detail} onOpenLightbox={handleOpenLightbox} />

          {/* Condiciones de fructificación */}
          <section>
            <h3 className="text-sm font-semibold uppercase tracking-widest text-muted mb-4">{t.condFruct}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="surface-subtle rounded-xl p-4 flex items-start gap-3">
                <div className="shrink-0">
                  <img src="/assets/images/icons/temperature.png" alt="Temperatura" height="36" width="36" />
                </div>
                <div>
                  <h4 className="text-coffee-light font-medium text-xs uppercase tracking-wide mb-1">{t.meteoTemp}</h4>
                  <p className="text-cream/70 text-sm leading-relaxed">
                    {detail.cond_temp || (
                      detail.family === 'Amanitaceae' && detail.edibility === 'excelente'
                        ? 'Noches frescas (8–14°C) con días cálidos. Requiere oscilación térmica diaria mínima de 15°C para estimular la fructificación.'
                        : detail.family === 'Morchellaceae'
                          ? 'Primavera temprana, entre 10–18°C de temperatura diurna. Tolerante a heladas nocturnas.'
                          : detail.family === 'Pleurotaceae'
                            ? 'Temperaturas bajas de otoño-invierno (2–15°C). Alta resistencia al frío.'
                            : 'Temperaturas frescas a moderadas (8–18°C). Mejor tras el primer frío otoñal.'
                    )}
                  </p>
                </div>
              </div>

              <div className="surface-subtle rounded-xl p-4 flex items-start gap-3">
                <div className="shrink-0">
                  <img src="/assets/images/icons/cloudy-sun.png" alt="Precipitación" height="36" width="36" />
                </div>
                <div>
                  <h4 className="text-coffee-light font-medium text-xs uppercase tracking-wide mb-1">{t.precipitacion}</h4>
                  <p className="text-cream/70 text-sm leading-relaxed">
                    {detail.cond_precip || (
                      detail.family === 'Cantharellaceae'
                        ? 'Mínimo 30–50mm en los 14 días previos. Prefiere periodos húmedos prolongados con buena infiltración.'
                        : detail.family === 'Morchellaceae'
                          ? 'Suelos húmedos por deshielo o lluvias primaverales. Evita encharcamientos.'
                          : '25–60mm en los 10–14 días previos. Fructificación óptima 5–10 días tras lluvia significativa.'
                    )}
                  </p>
                </div>
              </div>

              <div className="surface-subtle rounded-xl p-4 flex items-start gap-3">
                <div className="text-2xl shrink-0">🌱</div>
                <div>
                  <h4 className="text-coffee-light font-medium text-xs uppercase tracking-wide mb-1">{t.suelo}</h4>
                  <p className="text-cream/70 text-sm leading-relaxed">
                    {detail.cond_suelo || (
                      detail.family === 'Boletaceae'
                        ? 'Suelos ácidos a neutros, bien drenados. Prefiere substrato orgánico rico con pH 5–6.5. Micorriza con coníferas y caducifolios.'
                        : detail.family === 'Russulaceae'
                          ? 'Suelos forestales con horizonte orgánico bien desarrollado. pH ligeramente ácido (5–6).'
                          : detail.family === 'Amanitaceae'
                            ? 'Suelos calcáreos o silíceos según la especie. Requiere horizonte orgánico maduro y presencia de árboles huésped.'
                            : 'Suelos forestales húmedos con buena materia orgánica y drenaje moderado.'
                    )}
                  </p>
                </div>
              </div>

              <div className="surface-subtle rounded-xl p-4 flex items-start gap-3">
                <div className="shrink-0">
                  <img src="/assets/images/icons/search.png" alt="Requisitos especiales" height="36" width="36" />
                </div>
                <div>
                  <h4 className="text-coffee-light font-medium text-xs uppercase tracking-wide mb-1">{t.reqEspeciales}</h4>
                  <p className="text-cream/70 text-sm leading-relaxed">
                    {detail.cond_req || (
                      detail.scientificName === 'Amanita caesarea'
                        ? 'Requiere choque térmico pronunciado. Sensible a heladas. Aparece tras tormentas de verano en zonas templadas mediterráneas.'
                        : detail.scientificName === 'Morchella esculenta'
                          ? 'Choque térmico primaveral esencial. Favorecida por incendios previos o zonas de remoción del suelo. Cocinar siempre.'
                          : detail.scientificName === 'Pleurotus ostreatus'
                            ? 'Especie lignícola saprófita. No requiere árboles vivos. Tolera heladas. Mayor producción con días cortos (otoño-invierno).'
                            : detail.family === 'Cantharellaceae'
                              ? 'Imposibles de cultivar. Requieren micorriza con árboles vivos. Indicadoras de bosques maduros con buena salud ecológica.'
                              : 'Especie micorrizógena. Requiere presencia de árboles huésped adultos. Las condiciones óptimas varían por elevación y orientación.'
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              {[
                { label: t.barToleranciafrio, value: detail.family === 'Pleurotaceae' || detail.family === 'Morchellaceae' ? 90 : detail.family === 'Amanitaceae' && detail.edibility === 'excelente' ? 30 : 60, icon: '❄️' },
                { label: t.barNecesidadLluvia, value: detail.family === 'Cantharellaceae' ? 85 : detail.family === 'Boletaceae' ? 70 : 65, icon: '💧' },
                { label: t.barAltitudOptima, value: Math.round((((detail.elevationMax ?? 0) - (detail.elevationMin ?? 0)) / 2400) * 100), icon: '⛰️' },
              ].map((m, i) => (
                <div key={i} className="text-center">
                  <div className="text-sm mb-1">{m.icon}</div>
                  <div className="progress-bar mb-1">
                    <div className="progress-fill bg-bar" style={{ width: `${m.value}%` }} />
                  </div>
                  <div className="text-cream/40 text-xs">{m.label}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Morfología técnica */}
          {(detail.cap || detail.stem || detail.flesh) && (
            <section>
              <h3 className="text-sm font-semibold uppercase tracking-widest text-muted mb-4">{t.morfologia}</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {detail.cap && (
                  <div className="surface-subtle rounded-xl p-4">
                    <div className="text-center mb-3">
                      <svg width="60" height="40" viewBox="0 0 60 40" className="mx-auto">
                        <ellipse cx="30" cy="35" rx="28" ry="5" fill="rgba(var(--earth-rgb),0.3)" />
                        <path d="M5,32 Q15,10 30,8 Q45,10 55,32" fill="rgba(var(--earth-rgb),0.6)" stroke="rgba(var(--gold-rgb),0.5)" strokeWidth="1" />
                        <ellipse cx="30" cy="32" rx="27" ry="4" fill="rgba(var(--earth-rgb),0.4)" />
                      </svg>
                    </div>
                    <h4 className="text-coffee-light font-medium text-xs uppercase tracking-wide mb-2 text-center">{t.morfoSombrero}</h4>
                    <div className="space-y-1.5 text-xs text-cream/60">
                      <div><span className="text-cream/40">{t.morfoForma}</span> {detail.cap.forma}</div>
                      <div><span className="text-cream/40">{t.morfoColor}</span> {detail.cap.color}</div>
                      <div><span className="text-cream/40">{t.morfoDiametro}</span> {detail.cap.diametro}</div>
                      <div><span className="text-cream/40">{t.morfoSuperficie}</span> {detail.cap.superficie}</div>
                    </div>
                  </div>
                )}
                {detail.stem && (
                  <div className="surface-subtle rounded-xl p-4">
                    <div className="text-center mb-3">
                      <svg width="30" height="60" viewBox="0 0 30 60" className="mx-auto">
                        <rect x="10" y="5" width="10" height="45" rx="4" fill="rgba(var(--earth-rgb),0.5)" stroke="rgba(var(--gold-rgb),0.4)" strokeWidth="1" />
                        <ellipse cx="15" cy="52" rx="14" ry="5" fill="rgba(var(--earth-rgb),0.25)" />
                      </svg>
                    </div>
                    <h4 className="text-coffee-light font-medium text-xs uppercase tracking-wide mb-2 text-center">{t.morfoPie}</h4>
                    <div className="space-y-1.5 text-xs text-cream/60">
                      <div><span className="text-cream/40">{t.morfoForma}</span> {detail.stem.forma}</div>
                      <div><span className="text-cream/40">{t.morfoColor}</span> {detail.stem.color}</div>
                      <div><span className="text-cream/40">{t.morfoAltura}</span> {detail.stem.altura}</div>
                      <div><span className="text-cream/40">{t.morfoDiametro}</span> {detail.stem.diametro}</div>
                    </div>
                  </div>
                )}
                {detail.flesh && (
                  <div className="surface-subtle rounded-xl p-4">
                    <div className="text-center mb-3">
                      <svg width="50" height="50" viewBox="0 0 50 50" className="mx-auto">
                        <circle cx="25" cy="25" r="22" fill="none" stroke="rgba(var(--earth-rgb),0.5)" strokeWidth="1.5" strokeDasharray="4 2" />
                        <circle cx="25" cy="25" r="16" fill="rgba(var(--ink-warm-rgb),0.08)" />
                        <path d="M10,25 Q25,10 40,25 Q25,40 10,25" fill="rgba(var(--earth-rgb),0.2)" />
                      </svg>
                    </div>
                    <h4 className="text-coffee-light font-medium text-xs uppercase tracking-wide mb-2 text-center">{t.morfoCarne}</h4>
                    <div className="space-y-1.5 text-xs text-cream/60">
                      <div><span className="text-cream/40">{t.morfoColor}</span> {detail.flesh.color}</div>
                      <div><span className="text-cream/40">{t.morfoTextura}</span> {detail.flesh.textura}</div>
                      <div><span className="text-cream/40">{t.morfoOlor}</span> {detail.flesh.olor}</div>
                      <div><span className="text-cream/40">{t.morfoSabor}</span> {detail.flesh.sabor}</div>
                    </div>
                  </div>
                )}
              </div>
              {detail.sporePrint && (
                <div className="mt-3 flex items-center gap-2 text-xs text-cream/50 surface-subtle rounded-lg px-4 py-2">
                  <span className="text-cream/30">{t.esporada}</span> {detail.sporePrint}
                </div>
              )}
            </section>
          )}

          {/* Posibles Confusiones — solo si la API devuelve datos */}
          {detail.confusions?.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold uppercase tracking-widest text-muted mb-3">{t.posiblesConfusiones}</h3>
              <ConfusionesBlock species={detail} onViewSpecies={setSelectedSpecies} allSpecies={allSpecies} />
            </section>
          )}

          {/* Dónde encontrarla */}
          {compatZones.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold uppercase tracking-widest text-muted mb-1">{t.dondeEncontrar}</h3>
              <p className="text-cream/50 text-xs mb-3">{compatZones.length} {t.zonasCompatiblesLabel}</p>
              <LeafletMap
                zonas={compatZones}
                onZoneClick={setSelectedZone}
                height="300px"
                title={`Disponibilidad de ${detail.scientificName}`} />
            </section>
          )}
        </div>

        <div className="h-6" />
      </div>
    </div>
  )
}
