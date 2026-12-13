// =====================================================
// Privacy — /privacidad, public. The text lives in i18n (`privacy`). Its «delete your account» section has an
// anchor (#eliminar-cuenta): it is the web address Google Play asks for.
// =====================================================
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useApp } from '../contexts/AppContext'

const MAIL = 'hola@fungus.cat'

const withMail = text => text.split(MAIL).flatMap((part, i) => i === 0 ? [part] : [
  <a key={i} href={`mailto:${MAIL}`} className="underline underline-offset-2 hover:text-cream">{MAIL}</a>,
  part,
])

export default function Privacy() {
  const { t } = useApp()
  const { hash } = useLocation()
  const { title, updated, intro, sections } = t.privacy

  // After the frame: App scrolls to the top on every new page, and its effect runs later than this one
  useEffect(() => {
    if (!hash) return
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView())
    return () => cancelAnimationFrame(frame)
  }, [hash])

  const paragraphs = list => list?.map(p => <p key={p}>{withMail(p)}</p>)

  return (
    <article className="max-w-2xl mx-auto space-y-6">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-bold text-cream">{title}</h1>
        <p className="text-xs text-cream/50">{updated}</p>
        <p className="text-sm text-cream/80 leading-relaxed">{intro}</p>
      </header>

      {sections.map(({ id, h, p, li, after }) => {
        // The steps to delete the account have an order; the other lists do not
        const List = id ? 'ol' : 'ul'
        return (
          <section key={h} id={id} className="glass rounded-2xl p-5 space-y-3 text-sm text-cream/70 leading-relaxed scroll-mt-28">
            <h2 className="font-display text-xl font-bold text-cream">{h}</h2>
            {paragraphs(p)}
            {li && (
              <List className={`pl-5 space-y-1.5 ${id ? 'list-decimal' : 'list-disc'}`}>
                {li.map(item => <li key={item}>{withMail(item)}</li>)}
              </List>
            )}
            {paragraphs(after)}
          </section>
        )
      })}
    </article>
  )
}
