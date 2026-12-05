// Shared pieces of the performance harness: browser profiles, login, request recording.
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
export const { chromium } = require('playwright')

export const WEB = process.env.FUNGUS_PERF_WEB ?? 'https://fungus-ashen.vercel.app'
export const API = process.env.FUNGUS_PERF_API ?? 'https://fungus-api.onrender.com/api/v1'
export const EMAIL = process.env.FUNGUS_PERF_EMAIL
export const PASSWORD = process.env.FUNGUS_PERF_PASSWORD
export const hasLogin = Boolean(EMAIL && PASSWORD)

/** `cpu`: CDP CPU throttling rate (4 = four times slower, a stand-in for a mid phone). */
export const PROFILES = {
  desktop: { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, cpu: 1 },
  phone: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, cpu: 4, deviceScaleFactor: 2 },
}

/** Optional network shaping (CDP). Bytes per second; latency in ms. */
export const NETWORKS = {
  none: null,
  '4g': { latency: 60, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8 },
  '3g': { latency: 300, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
}

export async function launch() {
  return chromium.launch({ args: ['--no-sandbox'] })
}

/** A fresh context: empty browser cache, no cookies. Signed in when the account is configured. */
export async function newSession(browser, profileName, { login = true } = {}) {
  const p = PROFILES[profileName]
  const context = await browser.newContext({
    viewport: p.viewport,
    isMobile: p.isMobile,
    hasTouch: p.hasTouch,
    ...(p.deviceScaleFactor ? { deviceScaleFactor: p.deviceScaleFactor } : {}),
    locale: 'es-ES',
  })
  let loginMs = null
  if (login && hasLogin) {
    // The refresh cookie set here lets the app restore the session at boot (apiRefresh).
    const t0 = Date.now()
    const res = await context.request.post(`${API}/auth/login`, { data: { email: EMAIL, password: PASSWORD } })
    loginMs = Date.now() - t0
    if (!res.ok()) throw new Error(`login failed: HTTP ${res.status()}`)
  }
  const page = await context.newPage()
  if (p.cpu > 1) {
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: p.cpu })
  }
  return { context, page, loginMs }
}

export async function shapeNetwork(page, name) {
  const net = NETWORKS[name]
  if (!net) return
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', { offline: false, ...net })
}

/**
 * Records every request to the API (and the app's own files) with its timings.
 * `mark()` starts a measured step; `stop()` returns what finished since the mark.
 */
export function recorder(page) {
  const rows = []
  let t0 = Date.now()
  let pending = 0
  page.on('request', r => { if (isInteresting(r.url())) pending++ })
  page.on('requestfinished', async r => {
    if (!isInteresting(r.url())) return
    pending--
    try {
      const timing = r.timing()
      const res = await r.response()
      const sizes = await r.sizes()
      const h = res ? await res.allHeaders() : {}
      const encoded = Math.max(0, sizes.responseBodySize)
      rows.push({
        what: label(r.url()),
        method: r.method(),
        status: res?.status() ?? null,
        startMs: Math.round(timing.startTime - t0),
        waitMs: ms(timing.responseStart, timing.requestStart),
        downloadMs: ms(timing.responseEnd, timing.responseStart),
        endMs: Math.round(timing.startTime - t0 + timing.responseEnd),
        transferredKB: round1(encoded / 1024),
        encoding: h['content-encoding'] ?? '',
        cacheControl: h['cache-control'] ?? '',
        fromCache: sizes.responseBodySize <= 0 && res?.status() === 200,
      })
    } catch { /* a request cancelled mid-way: not a measurement */ }
  })
  page.on('requestfailed', r => { if (isInteresting(r.url())) pending-- })
  return {
    mark() { rows.length = 0; t0 = Date.now() },
    rows: () => rows.slice().sort((a, b) => a.startMs - b.startMs),
    pending: () => pending,
    elapsed: () => Date.now() - t0,
  }
}

const isInteresting = url => url.startsWith(API) || (url.startsWith(WEB) && /\.(js|css|bin|json)(\?|$)/.test(url)) || url === `${WEB}/`
const ms = (a, b) => (a >= 0 && b >= 0 ? Math.round(a - b) : null)
const round1 = n => Math.round(n * 10) / 10
function label(url) {
  const u = new URL(url)
  if (url.startsWith(API)) return `API ${u.pathname.replace('/api/v1', '')}${u.search ? ` ?${trim(u.search.slice(1))}` : ''}`
  return `WEB ${u.pathname}`
}
const trim = s => (s.length > 60 ? `${s.slice(0, 57)}…` : s)

/** Waits until nothing the harness watches is in flight for `quietMs` and the map's progress bar is gone. */
export async function settle(page, rec, { quietMs = 800, timeoutMs = 120000 } = {}) {
  const start = Date.now()
  let quietSince = null
  while (Date.now() - start < timeoutMs) {
    const bar = await page.locator('[role="progressbar"]').count()
    if (rec.pending() === 0 && bar === 0) {
      quietSince ??= Date.now()
      if (Date.now() - quietSince >= quietMs) return { settled: true, settleMs: rec.elapsed() - quietMs }
    } else quietSince = null
    await page.waitForTimeout(100)
  }
  return { settled: false, settleMs: rec.elapsed() }
}

/** Changes the address bar inside the running app (no reload), as a click would. */
export async function setQuery(page, query) {
  await page.evaluate(q => {
    window.history.pushState({}, '', `${window.location.pathname}?${q}`)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, query)
}
