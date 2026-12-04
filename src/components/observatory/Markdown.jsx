import { createContext, useContext } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useApp } from '../../contexts/AppContext'
import { ALLOWED_ELEMENTS, CLEAR_MARK, parsePhotoSrc, safeUrl } from '../../lib/markdownSafe'

const ALIGN = {
  izq: 'block w-full sm:float-left sm:w-1/2 sm:mr-4 sm:mb-2',
  der: 'block w-full sm:float-right sm:w-1/2 sm:ml-4 sm:mb-2',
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
    <span className={`${ALIGN[ref.align]} my-2`} data-photo-id={ref.id} data-align={ref.align}>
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
            : <p className="my-2 whitespace-pre-line">{children}</p>),
          // «Bloque»: a quote is a card (a tip, a warning). The photos placed in the text stay out of it
          blockquote: ({ children }) => (
            <blockquote data-testid="corner-note" className="corner-note my-3 flow-root rounded-xl bg-cream/[0.07] px-4 py-3 ring-1 ring-cream/10 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
              <InQuote.Provider value>{children}</InQuote.Provider>
            </blockquote>
          ),
          hr: () => <hr className="my-4 clear-both border-0 border-t border-cream/25" />,
          strong: ({ children }) => <strong className="font-semibold text-cream">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => <ul className="my-2 ml-5 list-disc space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="my-2 ml-5 list-decimal space-y-1">{children}</ol>,
          li: ({ children }) => <li>{children}</li>,
          h1: ({ children }) => <h3 className="mt-5 mb-1.5 font-display text-2xl font-semibold text-cream">{children}</h3>,
          h2: ({ children }) => <h3 className="mt-4 mb-1 text-lg font-semibold text-cream">{children}</h3>,
          h3: ({ children }) => <h3 className="mt-4 mb-1 text-base font-semibold text-cream">{children}</h3>,
          h4: ({ children }) => <h4 className="mt-3 mb-1 text-sm font-semibold text-cream">{children}</h4>,
          a: ({ href, children }) => (href
            ? <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2 text-cream hover:text-white">{children}</a>
            : <>{children}</>),
          table: ({ children }) => <div className="my-3 overflow-x-auto"><table className="w-full border-collapse text-left">{children}</table></div>,
          thead: ({ children }) => <thead className="border-b border-cream/25">{children}</thead>,
          tbody: ({ children }) => <tbody className="divide-y divide-cream/10">{children}</tbody>,
          tr: ({ children }) => <tr>{children}</tr>,
          th: ({ children, style }) => <th style={style} className="px-2 py-1.5 font-semibold text-cream">{children}</th>,
          td: ({ children, style }) => <td style={style} className="px-2 py-1.5 align-top">{children}</td>,
          img: ({ src }) => <Photo src={src} photos={photos} onOpenPhoto={onOpenPhoto} />,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}
