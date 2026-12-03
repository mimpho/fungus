// Colour literals left here are commented exceptions of the colour tokens (T5): black or white at an alpha (shadows, scrims, hairlines), the same in both themes. ArticleCallout's default colour is hex because callers build color+'18' as an alpha.
// ArticleModal.jsx — modal de artículos con ARTICLE_REGISTRY
// Los artículos se registran en src/articles/*.jsx y se importan en Micologia.jsx
import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { mockArticles, getLocalizedArticle } from '../../data/articles' // MOCK PERMANENTE — artículos son contenido JSX estático, sin backend (v4.5)
import { IC, getRGBAFromAsset } from '../../lib/helpers'
import { MODAL } from '../../lib/constants'
import { useApp } from '../../contexts/AppContext'

// ─── Helpers de artículo — exportados para uso en los archivos de contenido ──

export function ArticleSection({ title, children }) {
  return (
    <section className="mb-8">
      <h3 className="font-display text-xl text-muted mb-3 mt-6"
        style={{ borderLeft: '3px solid var(--color-coffee)', paddingLeft: '12px' }}>
        {title}
      </h3>
      {children}
    </section>
  )
}

export function ArticleP({ children, html }) {
  if (html) return (
    <p className="text-cream/80 leading-relaxed mb-4" style={{ fontSize: '15px' }}
      dangerouslySetInnerHTML={{ __html: html }} />
  )
  return (
    <p className="text-cream/80 leading-relaxed mb-4" style={{ fontSize: '15px' }}>
      {children}
    </p>
  )
}

// color debe ser hex — se usa para construir color+'18' y color+'35' como alpha
export function ArticleCallout({ emoji, children, html, color = '#8b6f47' }) {
  return (
    <div className="rounded-xl p-4 mb-6" style={{ background: getRGBAFromAsset(color, 0.09)}}>
      <p className="leading-relaxed text-muted" style={{ fontSize: '14px' }}>
        {emoji && <span className="mr-2 text-base">{emoji}</span>}
        {html ? <span dangerouslySetInnerHTML={{ __html: html }} /> : children}
      </p>
    </div>
  )
}

export function ArticleInfographic({ title, caption, children, infografiaLabel = 'Infografía' }) {
  return (
    <div className="my-8 rounded-2xl overflow-hidden" style={{ background: 'var(--infographic-bg)', border: '1px solid #ffffff0a' }}>
      <div className="px-5 pt-4 pb-2">
        <p className="text-xs font-semibold text-muted/40 uppercase tracking-widest mb-0.5">{infografiaLabel}</p>
        <p className="text-cream/75 font-medium text-sm">{title}</p>
      </div>
      <div className="px-4 pb-4">
        {children}
        {caption && <p className="text-xs text-cream/30 mt-2 text-center leading-snug">{caption}</p>}
      </div>
    </div>
  )
}

export function Fig({ fotos, idx, height = 'auto', openLightbox }) {
  return (
    <figure className="m-0 my-4 relative cursor-pointer group" style={{ height }}
      onClick={() => openLightbox(idx)}>
      <div className="h-full rounded-xl overflow-hidden">
        <img src={fotos[idx].url} alt={fotos[idx].caption}
          className="w-full h-full object-cover opacity-90 transition-transform duration-300 group-hover:scale-[1.02]" />
      </div>
      <div className="absolute inset-x-0 bottom-0 h-20 rounded-b-xl"
        style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.75), transparent)' }} />
      <figcaption className="hero-on-image absolute bottom-3 left-4 right-4 text-cream/85 text-xs leading-snug">
        <strong className="text-muted">Fig. {idx + 1}:</strong>{' '}
        {fotos[idx].caption.replace(/^Fig\. \d+ — /, '')}
      </figcaption>
      <div className="absolute top-3 right-3 p-1.5 rounded-lg bg-black/40 text-white/50 opacity-0 group-hover:opacity-100 transition-opacity">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z"/>
        </svg>
      </div>
    </figure>
  )
}

// ─── Registro global — los artículos se registran aquí ───────────────────────
export const ARTICLE_REGISTRY = {}

// ─── Modal wrapper ────────────────────────────────────────────────────────────
export function ArticleModal({ slug, onClose }) {
  const { lightbox, t, lang } = useApp()
  const [scrolled, setScrolled] = useState(false)
  const modalRef = useRef(null)
  const heroRef  = useRef(null)

  // Referencia estable a onClose para el listener de teclado
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose }, [onClose])


  // ESC cierra el modal — desactivado mientras el lightbox esté abierto
  // (el lightbox tiene su propio listener; si ambos estuvieran activos
  //  el ESC cerraría el lightbox Y el modal al mismo tiempo)
  useEffect(() => {
    if (lightbox) return  // el lightbox se ocupa del ESC
    const onKey = (e) => { if (e.key === 'Escape') onCloseRef.current() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [lightbox])  // se registra/desregistra cuando cambia el estado del lightbox

  if (!slug) return null
  const raw = mockArticles.find(a => a.slug === slug)
  if (!raw) return null
  const article = getLocalizedArticle(raw, lang)

  const locales = { es: 'es-ES', ca: 'ca-ES', en: 'en-GB' }
  const tagsLabel = article.tags.slice(0, 3)
    .map(tag => tag.charAt(0).toUpperCase() + tag.slice(1))
    .join(' · ')

  const dateLabel = article.date
    ? new Date(article.date).toLocaleDateString(locales[lang] ?? 'es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
    : null

  const Body = ARTICLE_REGISTRY[slug]

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-start justify-center modal-outer"
      style={{ background: MODAL.overlay, backdropFilter: 'blur(8px)', overflowY: 'auto' }}
      onClick={onClose}>
      <div ref={modalRef}
        onScroll={() => setScrolled((modalRef.current?.scrollTop ?? 0) > (heroRef.current?.offsetHeight ?? 224) * 0.85)}
        className="sm:my-8 rounded-2xl max-w-4xl w-full anim-scale modal-inner"
        style={MODAL.surface}
        onClick={e => e.stopPropagation()}>

        {/* Mini-barra sticky */}
        <div className={`glass-olive sticky top-0 z-20 flex items-center gap-3 px-4 overflow-hidden transition-all duration-200 sm:rounded-t-2xl ${scrolled ? 'max-h-20 py-3 opacity-100' : 'max-h-0 py-0 opacity-0 pointer-events-none'}`}
          style={{ borderBottom: scrolled ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
          <div className="flex-1 min-w-0">
            <p className="font-display text-xl font-semibold text-cream truncate">{article.title}</p>
            <p className="text-muted/80 text-xs truncate">{article.subtitle}</p>
          </div>
          <button onClick={onClose}
            className="p-2 rounded-lg text-cream/50 hover:text-cream hover:[background-color:var(--ui-surface-hover)] transition-all shrink-0">
            {IC.close}
          </button>
        </div>

        {/* Hero */}
        <div ref={heroRef} className="relative overflow-hidden rounded-b-2xl sm:rounded-2xl modal-header"
          style={{ minHeight: '224px', height: '52vh' }}>
          <img src={article.heroImage} className="w-full h-full object-cover object-center hero-img" alt={article.title} />
          <div className="absolute bottom-0 left-0 right-0 px-6 pb-8 hero-on-image">
            <p className="text-xs font-semibold uppercase tracking-widest mb-2 text-coffee-light">
              {tagsLabel}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl text-cream leading-tight mb-2 drop-shadow-lg">
              {article.title}
            </h1>
            <p className="text-muted/80 text-sm leading-relaxed max-w-2xl">{article.subtitle}</p>
            <div className="flex items-center gap-3 mt-4 text-xs text-cream/60">
              {dateLabel && <span>{dateLabel}</span>}
              {dateLabel && <span>·</span>}
              <span>{article.readingTime} {t.minLectura}</span>
            </div>
          </div>
          <button onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-lg bg-black/40 text-white/80 hover:text-white transition-all">
            {IC.close}
          </button>
        </div>

        {/* Cuerpo */}
        <div className="pt-6">
          {Body ? <Body /> : (
            <div className="p-8 text-center text-cream/40 text-sm">{t.contenidoNoDisp}</div>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
