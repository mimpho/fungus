/**
 * A whole-page message over a scene of the wood (the offline page's): the 404 and the error page. No app context, so it
 * also works when the app itself has failed. The scenes are SVG files with their own animation (public/assets/images/scenes).
 */
export function ForestMessage({ scene, title, text, children }) {
  return (
    <div className="flex flex-col items-center text-center px-4 py-6">
      <img src={`/assets/images/scenes/${scene}.svg`} alt="" width="360" height="314" className="w-full max-w-[420px] h-auto" />
      <h1 className="font-display text-4xl text-cream mt-5">{title}</h1>
      <p className="text-muted mt-2 max-w-[34ch]">{text}</p>
      <div className="flex flex-wrap justify-center gap-3 mt-6">{children}</div>
    </div>
  )
}

export const MESSAGE_BUTTON = 'inline-flex items-center justify-center min-h-[44px] px-6 rounded-lg text-sm font-medium transition-colors'
export const MESSAGE_PRIMARY = `${MESSAGE_BUTTON} bg-bar hover:bg-bar-hover text-white`
