import { useApp } from '../../contexts/AppContext'

/**
 * The map's main call to action, with a look of its own: a stone block with a small illustration that changes (the cards fall in one
 * after another), the title in the display face, a line under it and an arrow. «Observar zona» in the point's card and «Ver ficha» in the
 * species' sheet. The secondary action sits below it (`btn-card-outline`).
 *
 * `still`: nothing moves (a button of less weight, with one scene: it is drawn at once). `className` `cta-big--olive`: the primary olive instead of the stone, for the main one of two. With no `scenes` and no `subtitle` it is a button without illustration (add `cta-big--plain`: the text starts at the left padding). `scenes`: up to four components that draw one 80 × 80 scene each (see BigCtaScenes.jsx); the animation (src/styles/map.css) shows them
 * in turn in a 12 s loop. With «reduce motion» only the first one is drawn, still, and nothing moves.
 * The first entrance, in order: the first scene falls in, the text rises, the arrow slides in from the right.
 */
export function BigCta({ title, subtitle = null, onClick, disabled = false, scenes = [], testId, className = '', buttonRef, haspopup, still = false }) {
  const { lang } = useApp()
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-haspopup={haspopup}
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      className={`cta-big cta-big--n${scenes.length} ${still ? 'cta-big--still' : ''} ${className}`}
    >
      {scenes.length > 0 && (
        <svg className="cta-big__ill" viewBox="0 0 80 80" aria-hidden="true" focusable="false">
          {scenes.map((Scene, i) => (
            <g key={i} className={`cta-big__scene cta-big__scene--${i}`}><Scene lang={lang} /></g>
          ))}
        </svg>
      )}
      <span className="cta-big__body">
        <span className="cta-big__title font-display">{title}</span>
        {subtitle && <span className="cta-big__sub">{subtitle}</span>}
      </span>
      <span className="cta-big__arrow" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </span>
    </button>
  )
}
