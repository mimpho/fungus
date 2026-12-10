import { Lightbulb, OctagonAlert, TriangleAlert } from 'lucide-react'
import { Children, cloneElement, createContext, isValidElement, useContext } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useApp } from '../../contexts/AppContext'
import { parseStickerSrc } from '../../lib/cornerStickers'
import { ALLOWED_ELEMENTS, CLEAR_MARK, parseCallout, parsePhotoSrc, safeUrl } from '../../lib/markdownSafe'
import { Sticker } from './Stickers'

/** The typed notes: icon, title key, and the colour of each (tokens of the status colours, so both themes read). */
const CALLOUTS = {
  consejo: { Icon: Lightbulb, label: 'obsMdCalloutTip', rgb: 'var(--positive-rgb)' },
  aviso: { Icon: TriangleAlert, label: 'obsMdCalloutWarning', rgb: 'var(--warning-rgb)' },
  peligro: { Icon: OctagonAlert, label: 'obsMdCalloutDanger', rgb: 'var(--danger-rgb)' },
}

/** A quote's children without the `[!AVISO]` mark of its first line: `{ kind, children }`, or null for a plain quote. */
function splitCallout(children) {
  const list = Children.toArray(children)
  const first = list.findIndex(isValidElement)
  if (first < 0) return null
  const para = list[first]
  const inner = Children.toArray(para.props.children)
  if (typeof inner[0] !== 'string') return null
  const found = parseCallout(inner[0])
  if (!found) return null
  const rest = found.rest ? [found.rest, ...inner.slice(1)] : inner.slice(1)
  const next = [...list]
  if (rest.length) next[first] = cloneElement(para, {}, ...rest)
  else next.splice(first, 1)
  return { kind: found.kind, children: next }
}

const ALIGN = {
  izq: 'block w-full sm:float-left sm:w-1/2 sm:mr-5 sm:mb-3',
  der: 'block w-full sm:float-right sm:w-1/2 sm:ml-5 sm:mb-3',
  ancho: 'block w-full',
}

/** True inside a «Bloque» (a quote): the corner's photos are not drawn there. */
const InQuote = createContext(false)

/** The photo a `foto:<id>` stands for, from the corner's own list; nothing if it is not there (or inside a quote). */
function Photo({ src, photos, onOpenPhoto }) {
  const { t } = useApp()
  const quoted = useContext(InQuote)
  const ref = parsePhotoSrc(src)
  const index = ref && !quoted ? (photos ?? []).findIndex(p => p.id === ref.id) : -1
  if (index < 0) return null
  const photo = photos[index]
  const url = photo.large_url || photo.thumb_url
  if (!url) return null
  const label = t.obsPhotoOpen.replace('{n}', index + 1).replace('{total}', photos.length)
  const image = <img src={url} alt="" loading="lazy" decoding="async" className="w-full h-auto rounded-xl object-cover" />
  return (
    <span className={`${ALIGN[ref.align]} my-5`} data-photo-id={ref.id} data-align={ref.align}>
      {onOpenPhoto ? (
        <button type="button" onClick={() => onOpenPhoto(index)} aria-haspopup="dialog" aria-label={label} className="block w-full outline-none focus-visible:ring-2 focus-visible:ring-cream/40 rounded-xl">
          {image}
        </button>
      ) : image}
      {photo.description && <span data-testid="photo-caption" className="mt-1 block text-xs italic text-cream/65">{photo.description}</span>}
    </span>
  )
}

/**
 * A corner's description, from markdown. Only what `lib/markdownSafe.js` allows: no raw HTML, http(s)
 * links that open in a new tab, and the corner's own photos by id. `photos` is the corner's list
 * (with its signed URLs, and its description, which is drawn under it as its caption); `onOpenPhoto(index)` opens the viewer on that photo. A single newline is
 * a line break (the notes written before markdown keep their look). `compact` is the small map
 * panel's size.
 */
export function Markdown({ text, photos = null, onOpenPhoto = null, compact = false, className = '', ...rest }) {
  const { t, lang } = useApp()
  if (!text || !text.trim()) return null
  const body = compact ? 'text-sm text-cream/75' : 'text-sm text-cream/85'
  return (
    <div {...rest} className={`${body} break-words [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 flow-root ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        allowedElements={ALLOWED_ELEMENTS}
        unwrapDisallowed
        skipHtml
        urlTransform={safeUrl}
        components={{
          // A line with only `\` ends the wrap around a half-width photo; `---` does it too, and draws a rule
          p: ({ children }) => (children === CLEAR_MARK
            ? <div aria-hidden="true" data-clear="" className="clear-both" />
            : <p className="my-3 whitespace-pre-line">{children}</p>),
          // «Bloque»: a quote is a card (a tip, a warning). The photos placed in the text stay out of it
          blockquote: ({ children }) => {
            const typed = splitCallout(children)
            if (!typed) {
              return (
                <blockquote data-testid="corner-note" className="corner-note my-5 flow-root rounded-xl bg-cream/[0.07] px-4 py-3 ring-1 ring-cream/10 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                  <InQuote.Provider value>{children}</InQuote.Provider>
                </blockquote>
              )
            }
            const { Icon, label, rgb } = CALLOUTS[typed.kind]
            return (
              <blockquote
                data-testid="corner-note"
                data-callout={typed.kind}
                className="corner-note my-5 flow-root rounded-xl px-4 py-3 [&>*:last-child]:mb-0"
                style={{ background: `rgba(${rgb}, 0.14)`, boxShadow: `inset 3px 0 0 rgb(${rgb}), 0 0 0 1px rgba(${rgb}, 0.28)` }}
              >
                <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-cream">
                  <Icon size={15} strokeWidth={2.2} aria-hidden="true" />
                  {t[label]}
                </p>
                <InQuote.Provider value>{typed.children}</InQuote.Provider>
              </blockquote>
            )
          },
          hr: () => <hr className="my-7 clear-both border-0 border-t border-cream/25" />,
          strong: ({ children }) => <strong className="font-semibold text-cream">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => <ul className="my-4 ml-5 list-disc space-y-2">{children}</ul>,
          ol: ({ children }) => <ol className="my-4 ml-5 list-decimal space-y-2">{children}</ol>,
          li: ({ children }) => <li>{children}</li>,
          // More air above a title than under it, so each section reads as a block and its title sticks to its own text
          h1: ({ children }) => <h3 className="mt-10 mb-3 font-display text-2xl font-semibold text-cream">{children}</h3>,
          h2: ({ children }) => <h3 className="mt-9 mb-3 text-lg font-semibold text-cream">{children}</h3>,
          h3: ({ children }) => <h3 className="mt-7 mb-2.5 text-base font-semibold text-cream">{children}</h3>,
          h4: ({ children }) => <h4 className="mt-5 mb-2 text-sm font-semibold text-cream">{children}</h4>,
          a: ({ href, children }) => (href
            ? <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2 text-cream hover:text-white">{children}</a>
            : <>{children}</>),
          table: ({ children }) => <div className="my-5 overflow-x-auto"><table className="w-full border-collapse text-left">{children}</table></div>,
          thead: ({ children }) => <thead className="border-b border-cream/25">{children}</thead>,
          tbody: ({ children }) => <tbody className="divide-y divide-cream/10">{children}</tbody>,
          tr: ({ children }) => <tr>{children}</tr>,
          th: ({ children, style }) => <th style={style} className="px-2 py-1.5 font-semibold text-cream">{children}</th>,
          td: ({ children, style }) => <td style={style} className="px-2 py-1.5 align-top">{children}</td>,
          img: ({ src }) => {
            const sticker = parseStickerSrc(src)
            // A sticker is a small drawing in the line: beside a title it takes the title's height
            return sticker
              ? <Sticker id={sticker} lang={lang} size={40} className="inline-block align-middle mr-2 -mt-1" />
              : <Photo src={src} photos={photos} onOpenPhoto={onOpenPhoto} />
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}
