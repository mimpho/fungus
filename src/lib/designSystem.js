// =====================================================
// Design-system page helpers (src/pages/AdminDesignSystem.jsx): read tokens.css as the browser sees it
// and measure contrast from computed values. Pure DOM, no network.
// =====================================================

/** Declared custom properties by selector: { root: { '--x': 'var(--y)' }, light: { ... } } (the text as written in the CSS). */
export function readDeclarations() {
  const root = {}
  const light = {}
  const walk = rules => {
    for (const rule of rules) {
      if (rule.cssRules && !rule.selectorText) { walk(rule.cssRules); continue }
      if (!rule.selectorText || !rule.style) continue
      const selectors = rule.selectorText.split(',').map(s => s.trim())
      const target = selectors.includes(':root') ? root : selectors.includes('[data-theme="light"]') ? light : null
      if (!target) continue
      for (const prop of rule.style) if (prop.startsWith('--')) target[prop] = rule.style.getPropertyValue(prop).trim()
    }
  }
  for (const sheet of document.styleSheets) {
    try { walk(sheet.cssRules) } catch { /* a sheet from another origin */ }
  }
  return { root, light }
}

/**
 * Tokens that a [data-theme="light"] container would get wrong. Custom properties are resolved where they are declared and inherited
 * as values: a token written as `var(...)` or `color-mix(...)` in :root and not redeclared in the light block keeps the DARK value inside
 * a light container (on a real light page <html> is both, so it resolves with light values). The page redeclares these on its light
 * containers, with the same text, so they resolve there. Returns { '--name': 'declared text' }.
 */
export function derivedForLight({ root, light }) {
  const out = {}
  for (const [name, value] of Object.entries(root)) {
    if (/var\(|color-mix\(/.test(value) && !(name in light)) out[name] = value
  }
  return out
}

const RAMP = /^--(stone|olive|ground)-\d+$/

/** Where a token ends up: the ramp step it points to (`stone-700`), or its own text when it is a literal or a mix. */
export function traceToken(name, theme, { root, light }) {
  const path = [name]
  let current = name
  for (let i = 0; i < 8; i++) {
    const text = (theme === 'light' && light[current]) || root[current]
    if (text === undefined) return { path, ends: null, text: null }
    const m = text.match(/^var\((--[\w-]+)\)$/)
    if (!m) return { path, ends: RAMP.test(current) ? current.slice(2) : null, text }
    current = m[1]
    path.push(current)
    if (RAMP.test(current)) return { path, ends: current.slice(2), text }
  }
  return { path, ends: null, text: null }
}

const NUM = /-?\d*\.?\d+(?:e-?\d+)?/g

/** [r, g, b, a] (0-255, a 0-1) from a computed colour: rgb(), rgba() or color(srgb …). */
export function parseColor(css) {
  if (!css) return null
  const nums = css.match(NUM)?.map(Number)
  if (!nums || nums.length < 3) return null
  const srgb = css.startsWith('color(')
  const rgb = nums.slice(0, 3).map(n => (srgb ? n * 255 : n))
  let a = nums.length > 3 ? nums[3] : 1
  if (css.includes('%') && /\/\s*[\d.]+%/.test(css)) a /= 100
  return [...rgb, a]
}

/** The computed colour of any CSS colour expression (`var(--x)`, `rgba(var(--color-bar-rgb), 0.2)`) as it resolves inside `container`. */
export function resolveColor(container, expr) {
  const probe = document.createElement('span')
  probe.style.color = expr
  probe.style.display = 'none'
  container.appendChild(probe)
  const computed = probe.style.color ? getComputedStyle(probe).color : null
  probe.remove()
  return parseColor(computed)
}

/** `top` over `bottom`, both [r, g, b, a]; the result is opaque when `bottom` is. */
export function over(top, bottom) {
  const a = top[3] + bottom[3] * (1 - top[3])
  if (a === 0) return [0, 0, 0, 0]
  return [0, 1, 2].map(i => (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / a).concat(a)
}

/** The colour a stack of layers (bottom first) paints, over the page's colour if the first one is translucent. */
export function flatten(container, layers, page) {
  return layers.map(l => resolveColor(container, l)).reduce((acc, c) => (c ? over(c, acc) : acc), page)
}

const lin = c => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)

/** WCAG contrast ratio of two opaque colours. */
export function contrastRatio(fg, bg) {
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a)
  return (hi + 0.05) / (lo + 0.05)
}

export const toHex = ([r, g, b, a = 1]) => `#${[r, g, b].map(n => Math.round(n).toString(16).padStart(2, '0')).join('')}${a < 0.995 ? Math.round(a * 255).toString(16).padStart(2, '0') : ''}`
