// Colour literals left here are commented exceptions of the colour tokens (T5): black or white at an alpha (shadows, scrims, hairlines), the same in both themes.
import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { useParams, useSearchParams, useLocation } from 'react-router-dom'
import { useApp } from '../contexts/AppContext'
import { SpeciesCard, IC, slugify } from '../lib/helpers'
import { useSpecies } from '../hooks/useSpecies'
import { SearchFilterBar } from '../components/ui/SearchFilterBar'
import { FilterPanel } from '../components/ui/FilterPanel'
import { ActiveFilterChip } from '../components/ui/ActiveFilterChip'

const PER_PAGE = 24

const SHOW_FILTERS = [
  { id: 'todas',         tKey: 'showTodas',       emoji: '🍄' },
  { id: 'favoritas',     tKey: 'showFavoritas',   emoji: '❤️' },
  { id: 'excelente',     tKey: 'showExcelentes',  emoji: '⭐' },
  { id: 'comestible',    tKey: 'showComestibles', emoji: '✅' },
  { id: 'no_comestible', tKey: 'showNoComest',    emoji: '🚫' },
  { id: 'toxico',        tKey: 'showToxicas',     emoji: '⚠️' },
  { id: 'mortal',        tKey: 'showMortales',    emoji: '☠️' },
]

export default function Species() {
  const { t, favoriteSpecies, toggleFavorite, setSelectedSpecies, setSelectedFamily } = useApp()
  const { id: speciesSlug } = useParams()

  const { species } = useSpecies()

  // Sincronizar URL param → modal de especie
  useEffect(() => {
    if (speciesSlug) {
      const sp = species.find(s => slugify(s.scientificName) === speciesSlug)
      setSelectedSpecies(sp || null)
    } else {
      setSelectedSpecies(null)
    }
    return () => setSelectedSpecies(null)
  }, [speciesSlug, species])

  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchQuery, setSearchQuery] = useState('')

  // ── URL-synced filters ────────────────────────────────────────────────────
  const showFilter   = searchParams.get('filtro')  || 'todas'
  const orden        = searchParams.get('orden')   || 'alfa'
  const familyFilter = searchParams.get('familia') || ''

  const setShowFilter = (val) => setSearchParams(
    prev => { const p = new URLSearchParams(prev); if (val === 'todas') p.delete('filtro'); else p.set('filtro', val); p.delete('pagina'); return p },
    { replace: true }
  )
  const setOrden = (val) => setSearchParams(
    prev => { const p = new URLSearchParams(prev); if (val === 'alfa') p.delete('orden'); else p.set('orden', val); p.delete('pagina'); return p },
    { replace: true }
  )
  const setFamilyFilter = (val) => setSearchParams(
    prev => { const p = new URLSearchParams(prev); if (!val) p.delete('familia'); else p.set('familia', val); p.delete('pagina'); return p },
    { replace: true }
  )
  const [pillOpen, setPillOpen]       = useState(false)
  const [searchBarInView, setSearchBarInView] = useState(true)
  const searchBarRef    = useRef(null)
  const barRef          = useRef(null)   // ref sobre el propio SearchFilterBar para medir posición exacta
  const stickyRef       = useRef(null)   // the fixed copy of the bar: how high it sits depends on whether there is a header
  const stickyUpdateRef = useRef(null)   // guarda la fn update para llamarla fuera del scroll effect
  const [barRect, setBarRect] = useState(null)
  // showStickyBar: searchBarInView es la única autoridad. Si el inline bar está a la vista → sticky oculto.
  const showStickyBar = !searchBarInView

  // Fruiting month filter — activated via ?mes=N from Dashboard
  const monthFilter = parseInt(searchParams.get('mes') || '0', 10)
  const clearMonthFilter = () => setSearchParams(
    prev => { const p = new URLSearchParams(prev); p.delete('mes'); p.delete('pagina'); return p },
    { replace: true }
  )
  const monthLabel = monthFilter >= 1 && monthFilter <= 12
    ? new Date(2000, monthFilter - 1).toLocaleDateString('es-ES', { month: 'long' })
    : null

  // Página desde URL (?pagina=N), con sanidad
  const page = Math.max(1, parseInt(searchParams.get('pagina') || '1', 10))
  const setPage = (n) => setSearchParams(
    prev => { const p = new URLSearchParams(prev); p.set('pagina', String(n)); return p },
    { replace: false }
  )

  const uniqueFamilies = useMemo(() => [...new Set(species.map(e => e.family))].sort(), [species])
  const isFav = useCallback(e => favoriteSpecies.some(f => f.id === e.id), [favoriteSpecies])

  const filteredSpecies = useMemo(() => {
    let r = [...species]
    if (showFilter === 'favoritas')        r = r.filter(e => favoriteSpecies.some(f => f.id === e.id))
    else if (showFilter === 'excelente')    r = r.filter(e => e.edibility === 'excelente')
    else if (showFilter === 'comestible')   r = r.filter(e => ['bueno', 'comestible', 'precaucion'].includes(e.edibility))
    else if (showFilter === 'no_comestible') r = r.filter(e => e.edibility === 'no_comestible')
    else if (showFilter === 'toxico')       r = r.filter(e => e.edibility === 'toxico')
    else if (showFilter === 'mortal')       r = r.filter(e => e.edibility === 'mortal')
    if (monthFilter) r = r.filter(e => e.fruitingMonths.includes(monthFilter))
    if (familyFilter) r = r.filter(e => e.family === familyFilter)
    if (searchQuery) {
      const b = searchQuery.toLowerCase()
      r = r.filter(e =>
        e.scientificName.toLowerCase().includes(b) ||
        e.commonNames.some(n => n.toLowerCase().includes(b)) ||
        (e.synonyms || []).some(s => s.toLowerCase().includes(b))
      )
    }
    if (orden === 'alfa')   r.sort((a, b) => a.scientificName.localeCompare(b.scientificName))
    else if (orden === 'family') r.sort((a, b) => a.family.localeCompare(b.family))
    else if (orden === 'comest') {
      const p = { excelente: 0, bueno: 1, comestible: 2, precaucion: 3, no_comestible: 4, toxico: 5, mortal: 6 }
      r.sort((a, b) => (p[a.edibility] ?? 7) - (p[b.edibility] ?? 7))
    }
    return r
  }, [searchQuery, orden, showFilter, familyFilter, monthFilter, favoriteSpecies])

  const totalPages = Math.ceil(filteredSpecies.length / PER_PAGE)
  const pageItems  = filteredSpecies.slice((page - 1) * PER_PAGE, page * PER_PAGE)
  const activeFilters = (showFilter !== 'todas' ? 1 : 0) + (familyFilter ? 1 : 0) + (orden !== 'alfa' ? 1 : 0) + (monthFilter ? 1 : 0)

  // ── Sticky search bar ────────────────────────────────────────────────────
  // Un único scroll listener actualiza searchBarInView
  // del top real del bar en el viewport. Más fiable que IntersectionObserver
  // con threshold:1 para detectar el retorno al scroll=0.
  useEffect(() => {
    const update = () => {
      if (!barRef.current) return
      const top          = barRef.current.getBoundingClientRect().top
      const headerBottom = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0
      // The fixed bar takes over when the page's one reaches the height it sits at (24px under a header; lower without one)
      const stickTop     = (stickyRef.current && parseFloat(getComputedStyle(stickyRef.current).top)) || 24
      setSearchBarInView(top >= stickTop || headerBottom > 24)
    }
    stickyUpdateRef.current = update
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  // Re-evaluar estado del sticky cuando cambia el nº de resultados (p.ej. filtro activo → 0 resultados).
  // El scroll listener no se dispara tras un scroll programático (smooth) que termina sin evento,
  // por lo que searchBarInView puede quedar obsoleto. Llamar update() aquí lo resuelve.
  useEffect(() => { stickyUpdateRef.current?.() }, [filteredSpecies.length])

  // Cerrar el panel de filtros cuando el sticky se oculta (header tapa) o volvemos arriba
  useEffect(() => { if (!showStickyBar) setPillOpen(false) }, [showStickyBar])

  // Mide la posición exacta del SearchFilterBar para que el sticky se superponga exactamente
  useEffect(() => {
    const measure = () => {
      if (!barRef.current) return
      const r = barRef.current.getBoundingClientRect()
      setBarRect({ left: r.left, width: r.width })
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (barRef.current) ro.observe(barRef.current)
    window.addEventListener('resize', measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [])

  // ── Reset de paginador al cambiar filtros ────────────────────────────────
  // Queremos disparar solo cuando los filtros CAMBIAN, nunca en el primer mount.
  //
  // Problema con useRef(isFirstRender) simple:
  //   React StrictMode hace mount→cleanup→remount con la MISMA instancia.
  //   El ref queda a `false` tras el primer mount, y el remount lo ejecuta.
  //
  // Solución: dos efectos.
  //   1. Efecto "init" (deps=[]) cuya CLEANUP resetea el flag.
  //      StrictMode llama al cleanup entre mount y remount → el flag vuelve a false.
  //   2. Efecto "trabajo" comprueba el flag; si es false, lo activa y sale.
  //
  // Reset pagina=1 when searchQuery changes (filter setters already reset page themselves)
  const filterResetReady = useRef(false)
  useEffect(() => {
    return () => { filterResetReady.current = false }
  }, [])
  useEffect(() => {
    if (!filterResetReady.current) { filterResetReady.current = true; return }
    if (!location.pathname.startsWith('/especies')) return
    setSearchParams(prev => { const p = new URLSearchParams(prev); p.delete('pagina'); return p }, { replace: true })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery])
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }) }, [page])

  // Paginación con elipsis
  function pageItems2() {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
    const delta = 1
    const left  = Math.max(2, page - delta)
    const right = Math.min(totalPages - 1, page + delta)
    const items = [1]
    if (left > 2) items.push('…l')
    for (let i = left; i <= right; i++) items.push(i)
    if (right < totalPages - 1) items.push('…r')
    items.push(totalPages)
    return items
  }

  // ── Contenido del panel de filtros (reutilizado en inline y sticky dropdown) ──
  const filterContent = (
    <>
      <div className="mb-5">
        <p className="text-muted text-xs uppercase tracking-wider mb-3">{t.mostrar}</p>
        <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-2">
          {SHOW_FILTERS.map(f => (
            <button key={f.id} onClick={() => setShowFilter(f.id)}
              className={`py-2.5 rounded-lg text-xs font-medium transition-all flex flex-col sm:flex-row items-center gap-1 sm:px-3.5 ${showFilter === f.id ? 'bg-bar text-white' : 'filter-pill-inactive'}`}>
              <span className="text-base sm:text-sm">{f.emoji}</span>{t[f.tKey]}
            </button>
          ))}
        </div>
      </div>
      <div className="mb-5">
        <p className="text-muted text-xs uppercase tracking-wider mb-3">{t.familiaLabel}</p>
        <div className="relative sm:inline-block sm:min-w-[220px]">
          <select value={familyFilter} onChange={e => setFamilyFilter(e.target.value)}
            className="w-full px-4 py-3 pr-10 rounded-lg text-sm text-cream outline-none cursor-pointer appearance-none"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <option value="" style={{ background: 'var(--color-modal)' }}>{t.todasLasFamilias}</option>
            {uniqueFamilies.map(f => <option key={f} value={f} style={{ background: 'var(--color-modal)' }}>{f}</option>)}
          </select>
          <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-cream/50">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </div>
        </div>
      </div>
      <div className="mb-5">
        <p className="text-muted text-xs uppercase tracking-wider mb-3">{t.ordenarPor}</p>
        <div className="flex flex-col sm:flex-row gap-2">
          {[
            { id: 'alfa',   label: t.sortNombreAZ },
            { id: 'family', label: t.sortFamilia },
            { id: 'comest', label: t.sortComestibilidad },
          ].map(op => (
            <button key={op.id} onClick={() => setOrden(op.id)}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-lg text-sm text-left transition-all ${orden === op.id ? 'bg-bar/20 text-coffee-light' : 'filter-pill-inactive'}`}>
              <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${orden === op.id ? 'bg-bar' : 'bg-white/20'}`}>
                {orden === op.id && <span className="w-1.5 h-1.5 bg-white rounded-full" />}
              </span>
              {op.label}
            </button>
          ))}
        </div>
      </div>
      <div className="sm:flex sm:justify-end">
        <button onClick={() => setPillOpen(false)}
          className="w-full sm:w-auto sm:px-6 py-3 bg-bar text-white rounded-lg font-medium hover:bg-bar-hover transition-colors">
          Ver {filteredSpecies.length} especie{filteredSpecies.length !== 1 ? 's' : ''}
        </button>
      </div>
    </>
  )

  return (
    <>
    <div className="space-y-6 anim-up pb-6">
      {/* Header + barra búsqueda: 3 columnas simétricas → barra siempre centrada */}
      <div className="flex flex-col md:grid md:grid-cols-[1fr_minmax(0,600px)_1fr] md:items-center gap-4">
        <div>
          <h2 className="font-display text-4xl font-semibold text-cream">{t.especies}</h2>
          <p className="text-muted text-sm mt-1">{filteredSpecies.length} {t.especiesEncontradas}</p>
        </div>
        {/* opacity:0 cuando el sticky está activo → evita ver la barra inline de fondo */}
        <div ref={searchBarRef} style={{ opacity: searchBarInView ? 1 : 0, transition: 'opacity 0.15s ease' }}>
          <div ref={barRef} className="w-full">
            <SearchFilterBar
              variant="split"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onClear={() => setSearchQuery('')}
              placeholder={t.buscarEspecies}
              onFilterClick={() => setPillOpen(p => !p)}
              onSearchFocus={() => setPillOpen(false)}
              activeFilters={activeFilters}
              className="w-full"
              theme="light"
            />
          </div>
        </div>
        {/* Columna derecha vacía — mantiene simetría con la columna del título */}
        <div className="hidden md:block" />
      </div>

      {/* Panel filtros — en sticky mode: hideDesktop=true, mobile bottom-sheet sigue activo */}
      <FilterPanel isOpen={pillOpen} onClose={() => setPillOpen(false)} hideDesktop={showStickyBar}>
        {filterContent}
      </FilterPanel>

      {/* Chips filtros activos */}
      {(showFilter !== 'todas' || familyFilter || monthFilter > 0) && (
        <div className="flex flex-wrap gap-2">
          {monthFilter > 0 && monthLabel && (
            <ActiveFilterChip key="mf" emoji="🌱" label={`${t.fructificaEn} ${monthLabel}`} onRemove={clearMonthFilter} />
          )}
          {showFilter !== 'todas' && (() => {
            const f = SHOW_FILTERS.find(f => f.id === showFilter)
            return <ActiveFilterChip key="sf" emoji={f?.emoji} label={t[f?.tKey]} onRemove={() => setShowFilter('todas')} />
          })()}
          {familyFilter && <ActiveFilterChip key="ff" emoji="🔬" label={familyFilter} onRemove={() => setFamilyFilter('')} />}
        </div>
      )}

      {/* Grid */}
      {pageItems.length === 0 ? (
        <div className="text-center py-16 text-cream/70">
          <div className="text-4xl mb-3">🔍</div>
          <p>{t.sinResultados}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {pageItems.map((e, i) => (
            <SpeciesCard key={e.id} species={e}
              onOpen={setSelectedSpecies}
              isFav={isFav(e)}
              onToggleFav={toggleFavorite}
              animDelay={i * 0.04}
            />
          ))}
        </div>
      )}

      {/* Paginación */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-1.5 pt-4 flex-wrap">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm btn-secondary disabled:opacity-25 disabled:cursor-not-allowed transition-all shrink-0">
            {IC.chevron('left')}
          </button>
          {pageItems2().map((item, i) =>
            typeof item === 'number' ? (
              <button key={item} onClick={() => setPage(item)}
                className={`w-8 h-8 rounded-lg text-sm font-medium transition-all shrink-0 ${item === page ? 'bg-bar text-white' : 'text-cream/40 hover:text-cream hover:[background-color:var(--ui-surface-subtle-mid)]'}`}>
                {item}
              </button>
            ) : (
              <span key={item + i} className="w-6 text-center text-cream/25 text-sm select-none">…</span>
            )
          )}
          <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
            className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm btn-secondary disabled:opacity-25 disabled:cursor-not-allowed transition-all shrink-0">
            {IC.chevron('right')}
          </button>
          <span className="text-cream/30 text-xs ml-1 shrink-0">{page}/{totalPages}</span>
        </div>
      )}
    </div>

    {/* ── Sticky bar: siempre renderizada cuando barRect existe; CSS transition para entrada/salida ── */}
    {barRect && (
      <div
        ref={stickyRef}
        className={`fixed z-30 flex flex-col transition-[opacity,transform] duration-200 ease-out ${
          showStickyBar ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2 pointer-events-none'
        }`}
        style={{ top: 'var(--float-menu-top, 24px)', left: barRect.left, width: barRect.width, maxWidth: `calc(100vw - var(--float-menu-reserve, 0px) - ${barRect.left}px)`, filter: 'drop-shadow(0 6px 24px rgba(0,0,0,0.5))' }}>
        <SearchFilterBar
          variant="split"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          onClear={() => setSearchQuery('')}
          placeholder={t.buscarEspecies}
          onFilterClick={() => setPillOpen(p => !p)}
          onSearchFocus={() => setPillOpen(false)}
          activeFilters={activeFilters}
          className="w-full"
          theme="light"
        />
        {/* Dropdown filtros flotante — solo desktop, estilo oscuro */}
        <div className={`hidden sm:block glass-olive-80 w-full rounded-2xl overflow-hidden transition-all duration-300 ${pillOpen ? 'max-h-[700px] opacity-100 mt-1' : 'max-h-0 opacity-0 pointer-events-none'}`}>
          <div className="px-5 py-5">
            {filterContent}
          </div>
        </div>
      </div>
    )}
    </>
  )
}
