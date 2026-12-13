// =====================================================
// AppContext — estado global de la app
// =====================================================
import { createContext, useContext, useState, useEffect, useRef } from 'react'
import { i18n } from '../data/i18n'
import { clearDrafts } from '../lib/cornerDraft'
import { mockSpecies } from '../data/species'
import { mockZones } from '../data/zones'
import {
  apiLogin,
  apiRegister,
  apiGoogleLogin,
  apiLogout,
  apiRefresh,
  apiUpdateProfile,
  apiFollowZone,
  apiUnfollowZone,
  apiFavSpecies,
  apiUnfavSpecies,
  apiGetFavSpecies,
  apiGetFollowedZones,
  apiDeleteAccount,
  migrateLocalFavoritesToApi,
  apiGetMe,
} from '../services/authService'

const AppContext = createContext(null)

const STORAGE_KEY = 'fungus_v3'

function loadStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch { return {} }
}

function saveStorage(data) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)) } catch {}
}

export function AppProvider({ children }) {
  const saved = loadStorage()

  // ── i18n ────────────────────────────────────────────────────────────────────
  const [lang, setLang] = useState(saved.lang || 'es')

  // ── Theme ────────────────────────────────────────────────────────────────────
  // 'system' follows the OS/browser media preference; 'dark'/'light' override.
  const [themeMode, _setThemeMode] = useState(saved.themeMode || 'system')

  function setThemeMode(mode) {
    _setThemeMode(mode)
  }

  // Apply [data-theme] on <html> whenever themeMode or the OS preference changes.
  useEffect(() => {
    function apply() {
      let resolved = themeMode
      if (resolved === 'system') {
        resolved = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
      }
      document.documentElement.setAttribute('data-theme', resolved)
      // The installed app's status bar takes this colour: the page and the map's bars (--color-page) in each theme.
      // literal on purpose: a meta tag cannot read CSS variables
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'light' ? '#ebe6dd' : '#2b2a26')
    }
    apply()
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [themeMode])

  // ── User data (persisted in localStorage for guests, API for auth users) ───
  const [followedZones, setFollowedZones]     = useState(saved.zonas     || [])
  const [favoriteSpecies, setFavoriteSpecies] = useState(saved.favoritos || [])
  const [profile, setProfile]                 = useState(saved.profile   || { name: 'Mycologist', email: '' })

  // ── Auth ─────────────────────────────────────────────────────────────────────
  const [user, setUser]             = useState(null)
  const [authLoading, setAuthLoading] = useState(true)   // true until initial refresh resolves
  const [authModal, setAuthModal]   = useState(null)      // null | 'login' | 'register'

  // Tracks whether the initial session restore (apiRefresh) has settled.
  // FedCM can fire the Google callback before apiRefresh completes — we use this
  // ref to detect that case and avoid running the migration twice.
  const sessionRestoredRef = useRef(false)

  // ── Modal stack ─────────────────────────────────────────────────────────────
  const [selectedZone, setSelectedZone]       = useState(null)
  const [selectedSpecies, setSelectedSpecies] = useState(null)
  const [selectedFamily, setSelectedFamily]   = useState(null)
  const [lightbox, setLightbox]               = useState(null)
  const [creditsOpen, setCreditsOpen]         = useState(false) // sources and credits modal (Layout renders it)

  // ── Persist lang + themeMode + guest follows/favs to localStorage ───────────
  // When authenticated, follows/favs are in the DB — we still keep localStorage
  // as a local cache so the UI is instant on page load.
  useEffect(() => {
    saveStorage({ lang, themeMode, zonas: followedZones, favoritos: favoriteSpecies, profile })
  }, [lang, themeMode, followedZones, favoriteSpecies, profile])

  // ── Silent session restore on mount ─────────────────────────────────────────
  useEffect(() => {
    apiRefresh().then(async restoredUser => {
      if (restoredUser) {
        setUser(restoredUser)
        await loadUserDataFromApi()
      }
      sessionRestoredRef.current = true
      setAuthLoading(false)
    })
  }, [])

  const t = i18n[lang] || i18n.es
  const isAuthenticated = user !== null

  // ── Load user data (favorites + followed zones) from API ────────────────────
  // Called after any login / session restore. Resolves bare IDs returned by the
  // API against the local mock arrays so state stores full objects (same shape
  // as when the user toggles from the UI).
  async function loadUserDataFromApi() {
    try {
      const [favIds, zoneIds] = await Promise.all([
        apiGetFavSpecies(),
        apiGetFollowedZones(),
      ])
      const favSpecies = favIds
        .map(({ species_id }) => mockSpecies.find(s => s.id === species_id))
        .filter(Boolean)
      const zones = zoneIds
        .map(({ zone_id }) => mockZones.find(z => z.id === zone_id))
        .filter(Boolean)
      setFavoriteSpecies(favSpecies)
      setFollowedZones(zones)
    } catch {
      // Non-critical — keep whatever was in localStorage
    }
  }

  // ── Auth actions ─────────────────────────────────────────────────────────────

  async function login(email, password) {
    const data = await apiLogin(email, password)     // throws on error
    setUser(data.user)
    // Migrate localStorage follows/favs to API, then load the full server state
    const local = loadStorage()
    await migrateLocalFavoritesToApi(local.zonas || [], local.favoritos || [])
    await loadUserDataFromApi()
    setAuthModal(null)
    return data.user
  }

  async function register(email, password, firstName, lastName, birthDate) {
    const data = await apiRegister(email, password, firstName, lastName, birthDate)  // throws on error
    setUser(data.user)
    const local = loadStorage()
    await migrateLocalFavoritesToApi(local.zonas || [], local.favoritos || [])
    await loadUserDataFromApi()
    setAuthModal(null)
    return data.user
  }

  async function loginWithGoogle(idToken) {
    const data = await apiGoogleLogin(idToken)   // throws on error
    setUser(data.user)

    // FedCM re-fires this callback on every page reload (Chrome re-sends the
    // cached credential automatically). Only migrate localStorage on a genuine
    // first login — i.e. before apiRefresh had a chance to restore a session.
    // loadUserDataFromApi and setAuthModal must always run regardless.
    if (!sessionRestoredRef.current) {
      const local = loadStorage()
      await migrateLocalFavoritesToApi(local.zonas || [], local.favoritos || [])
    }
    await loadUserDataFromApi()
    setAuthModal(null)
    return data.user
  }

  async function updateUserProfile(firstName, lastName, birthDate) {
    const updated = await apiUpdateProfile(firstName, lastName, birthDate)  // throws on error
    setUser(updated)
    return updated
  }

  async function logout() {
    await apiLogout()
    clearDrafts(window.localStorage, user?.id ?? user?.email) // the corners' unsaved drafts stay with the session
    setUser(null)
    // Clear persisted follows/favs so a subsequent guest session starts clean
    setFollowedZones([])
    setFavoriteSpecies([])
    saveStorage({ lang, zonas: [], favoritos: [], profile })
  }

  async function deleteAccount() {
    await apiDeleteAccount()
    clearDrafts(window.localStorage, user?.id ?? user?.email)
    setUser(null)
    setFollowedZones([])
    setFavoriteSpecies([])
    saveStorage({ lang, zonas: [], favoritos: [], profile })
  }

  /** Re-fetch /me and update the in-memory user. Used after email verification. */
  async function refreshUser() {
    const updated = await apiGetMe()
    if (updated) setUser(updated)
    return updated
  }

  // ── Follow / Favorite toggles ────────────────────────────────────────────────
  // Auth gate: if not logged in, show login modal instead of acting.
  // When authenticated, updates both local state (instant UI) + API.

  function toggleFollow(zone) {
    if (!isAuthenticated) {
      setAuthModal('login')
      return
    }
    const isFollowing = followedZones.some(z => z.id === zone.id)
    if (isFollowing) {
      setFollowedZones(prev => prev.filter(z => z.id !== zone.id))
      apiUnfollowZone(zone.id).catch(() => {})   // fire and forget; local state is source of truth
    } else {
      setFollowedZones(prev => [...prev, zone])
      apiFollowZone(zone.id).catch(() => {})
    }
  }

  function toggleFavorite(species) {
    if (!isAuthenticated) {
      setAuthModal('login')
      return
    }
    const isFav = favoriteSpecies.some(s => s.id === species.id)
    if (isFav) {
      setFavoriteSpecies(prev => prev.filter(s => s.id !== species.id))
      apiUnfavSpecies(species.id).catch(() => {})
    } else {
      setFavoriteSpecies(prev => [...prev, species])
      apiFavSpecies(species.id).catch(() => {})
    }
  }

  return (
    <AppContext.Provider value={{
      // i18n
      lang, setLang, t,
      // theme
      themeMode, setThemeMode,
      // persistentes
      followedZones, toggleFollow,
      favoriteSpecies, toggleFavorite,
      profile, setProfile,
      // auth
      user, isAuthenticated, authLoading,
      login, register, loginWithGoogle, logout, updateUserProfile, deleteAccount, refreshUser,
      authModal, setAuthModal,
      // modal stack
      selectedZone, setSelectedZone,
      selectedSpecies, setSelectedSpecies,
      selectedFamily, setSelectedFamily,
      lightbox, setLightbox,
      creditsOpen, setCreditsOpen,
    }}>
      {children}
    </AppContext.Provider>
  )
}

// Hook de conveniencia
export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
