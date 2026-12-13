// The four #4285F4/#34A853/#FBBC05/#EA4335 fills are Google's logo: brand colours, commented exceptions of the colour tokens (T5).
// =====================================================
// AuthModal — modal de login / registro
// Se abre cuando el usuario intenta guardar favs o seguir zonas sin estar logado,
// o cuando hace clic en el botón de login del perfil.
// =====================================================
import { useState, useEffect, useRef } from 'react'
import { useApp } from '../../contexts/AppContext'
import { IC } from '../../lib/helpers'
import { MODAL } from '../../lib/constants'
import { apiForgotPassword, translateApiError } from '../../services/authService'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''

export function AuthModal({ initialTab = 'login', onClose }) {
  const { t, login, register, loginWithGoogle } = useApp()

  const [tab, setTab] = useState(initialTab)  // 'login' | 'register' | 'forgot'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [resetSent, setResetSent] = useState(false)  // 'forgot' tab: the request went through

  const emailRef = useRef(null)
  const googleBtnRef = useRef(null)
  const googleInitRef = useRef(false)   // guard against StrictMode double-invoke

  // Focus email on open
  useEffect(() => { emailRef.current?.focus() }, [])

  // Reset error when switching tabs or typing
  useEffect(() => { setError(null) }, [tab, email, password, firstName, lastName])
  useEffect(() => { setResetSent(false) }, [tab])

  // Close on ESC
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  // Render Google's button using renderButton() (FedCM-compatible).
  //
  // IMPORTANT — why no overlay:
  // In FedCM mode (production) Chrome renders the button as a cross-origin
  // <iframe allow="identity-credentials-get">. Chrome's anti-clickjacking
  // protection blocks pointer events on iframes whose ancestor has opacity: 0,
  // so the invisible-overlay pattern silently breaks. The button must be
  // genuinely visible to the user for FedCM clicks to register.
  //
  // We use theme="filled_black" so the button blends naturally with our dark UI.
  //
  // Timing: GIS script loads with `async defer` so window.google may not be
  // ready when the modal mounts. We handle both cases:
  //   a) window.google already available → initialize + renderButton immediately
  //   b) window.google not yet available → wait for the script's load event
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return

    function initGoogle() {
      if (!window.google?.accounts?.id) return
      const container = googleBtnRef.current
      if (!container || googleInitRef.current) return
      googleInitRef.current = true

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async ({ credential }) => {
          setError(null)
          setGoogleLoading(true)
          try {
            await loginWithGoogle(credential)
            onClose()
          } catch (err) {
            setError(translateApiError(err.message, t))
          } finally {
            setGoogleLoading(false)
          }
        },
      })

      window.google.accounts.id.renderButton(container, {
        type: 'standard',
        size: 'large',
        text: 'continue_with',
        theme: 'filled_black',
        width: 400, // Force a width larger than the modal to ensure overlap
      })
    }

    if (window.google?.accounts?.id) {
      initGoogle()
    } else {
      const script = document.querySelector('script[src*="accounts.google.com/gsi/client"]')
      if (script) {
        script.addEventListener('load', initGoogle, { once: true })
        return () => script.removeEventListener('load', initGoogle)
      }
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      if (tab === 'forgot') {
        // The answer is the same whether or not the email is registered
        await apiForgotPassword(email)
        setResetSent(true)
        return
      }
      if (tab === 'login') {
        await login(email, password)
      } else {
        await register(email, password, firstName, lastName, birthDate || undefined)
      }
      onClose()
    } catch (err) {
      setError(translateApiError(err.message, t))
    } finally {
      setLoading(false)
    }
  }

  const isLogin = tab === 'login'
  const isForgot = tab === 'forgot'

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 modal-outer"
      style={{ background: MODAL.overlay, backdropFilter: 'blur(8px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="relative rounded-2xl w-full max-w-sm p-6 anim-scale" style={MODAL.surface}>

        {/* Close — absolute para no empujar la imagen */}
        <button onClick={onClose} className="absolute top-4 right-4 text-cream/40 hover:text-cream transition-colors p-1">
          {IC.close}
        </button>

        {/* Header */}
        <div className="flex flex-col items-center mb-6">
          <img src="/assets/images/placeholder.png" alt="" className="logo-adaptive h-20 w-20 object-contain opacity-70" />
        </div>

        {isForgot && (
          <div className="mb-6">
            <h2 className="font-display text-xl font-semibold text-cream mb-2">{t.resetForgotTitle}</h2>
            <p className="text-cream/50 text-sm leading-relaxed">{t.resetForgotIntro}</p>
          </div>
        )}

        {/* Tabs */}
        <div className={`flex gap-6 mb-6 border-b border-white/[0.08] ${isForgot ? 'hidden' : ''}`}>
          {[['login', t.iniciarSesion ?? 'Iniciar sesión'], ['register', t.registrarse ?? 'Registrarse']].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`pb-3 text-sm font-medium transition-all border-b-2 -mb-px ${tab === key
                ? 'text-cream border-bar'
                : 'text-cream/40 border-transparent hover:text-cream/70'
                }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-muted text-xs uppercase tracking-wide block mb-1.5">
              Email
            </label>
            <input
              ref={emailRef}
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="hola@ejemplo.com"
              className="w-full surface-input rounded-lg px-4 py-2.5 text-cream text-sm outline-none focus:ring-1 focus:ring-bar/50 transition-all"
            />
          </div>

          {!isForgot && (
          <div>
            <label className="text-muted text-xs uppercase tracking-wide block mb-1.5">
              {t.contrasena ?? 'Contraseña'}
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              placeholder={isLogin ? '••••••••' : t.minPass ?? 'Mínimo 8 caracteres'}
              className="w-full surface-input rounded-lg px-4 py-2.5 text-cream text-sm outline-none focus:ring-1 focus:ring-bar/50 transition-all"
            />
            {isLogin && (
              <button
                type="button"
                onClick={() => setTab('forgot')}
                className="mt-2 text-cream/50 hover:text-cream text-xs transition-colors"
              >
                {t.resetForgotLink}
              </button>
            )}
          </div>
          )}

          {/* Extra fields — registro only */}
          {!isLogin && !isForgot && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-muted text-xs uppercase tracking-wide block mb-1.5">
                    {t.nombre ?? 'Nombre'}
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    required
                    autoComplete="given-name"
                    placeholder="Maria"
                    className="w-full surface-input rounded-lg px-4 py-2.5 text-cream text-sm outline-none focus:ring-1 focus:ring-bar/50 transition-all"
                  />
                </div>
                <div>
                  <label className="text-muted text-xs uppercase tracking-wide block mb-1.5">
                    {t.apellidos ?? 'Apellidos'}
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    required
                    autoComplete="family-name"
                    placeholder="García"
                    className="w-full surface-input rounded-lg px-4 py-2.5 text-cream text-sm outline-none focus:ring-1 focus:ring-bar/50 transition-all"
                  />
                </div>
              </div>
              <div>
                <label className="text-muted text-xs uppercase tracking-wide block mb-1.5">
                  {t.fechaNacimiento ?? 'Fecha de nacimiento'}
                  <span className="normal-case ml-1 opacity-50">({t.opcional ?? 'Opcional'})</span>
                </label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={e => setBirthDate(e.target.value)}
                  autoComplete="bday"
                  max={new Date().toISOString().split('T')[0]}
                  className="w-full surface-input rounded-lg px-4 py-2.5 text-cream text-sm outline-none focus:ring-1 focus:ring-bar/50 transition-all"
                />
              </div>
            </>
          )}

          {isForgot && resetSent && (
            <p role="status" className="text-cream/80 text-sm bg-white/[0.06] rounded-xl px-4 py-2.5 leading-relaxed">
              {t.resetForgotSent}
            </p>
          )}

          {/* Error */}
          {error && (
            <p className="text-red-400 text-sm bg-red-400/10 rounded-xl px-4 py-2.5">
              {error}
            </p>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg text-sm font-medium bg-bar hover:bg-bar-hover text-white transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading
              ? '...'
              : isForgot
                ? t.resetForgotSend
                : isLogin
                  ? (t.iniciarSesion ?? 'Iniciar sesión')
                  : (t.registrarse ?? 'Registrarse')
            }
          </button>
          {isForgot && (
            <button
              type="button"
              onClick={() => setTab('login')}
              className="w-full text-cream/50 hover:text-cream text-sm transition-colors"
            >
              {t.resetBackToLogin}
            </button>
          )}
        </form>

        {/* Google sign-in — shown whenever client ID is configured.
            The button is rendered natively by GIS (renderButton) so it is
            genuinely visible. Chrome's FedCM anti-clickjacking protection
            blocks clicks on opacity-0 iframes, so an invisible overlay does
            not work in production. theme="filled_black" matches our dark UI. */}
        {GOOGLE_CLIENT_ID && !isForgot && (
          <>
            <div className="flex items-center gap-3 my-4">
              <div className="flex-1 h-px surface-divider" />
              <span className="text-cream/30 text-xs">{t.o ?? 'o'}</span>
              <div className="flex-1 h-px surface-divider" />
            </div>

            {/* Inverted overlay pattern:
                - Google's real button is rendered visibly (required by FedCM — Chrome
                  blocks pointer events on iframes whose ancestor has opacity: 0)
                - Our custom-styled div sits on top with pointer-events-none so clicks
                  pass through to Google's iframe underneath
                - overflow-hidden + rounded-xl on the wrapper clips Google's button
                  visually so our styling defines the shape */}
            {/* min-h matches the submit button (py-3 + text-sm line-height ≈ 48px).
                bg on googleBtnRef fills the container edges so the Google iframe's
                negative margins don't bleed through before the overlay starts. */}
            <div className="relative w-full rounded-lg overflow-hidden min-h-[48px] flex items-center justify-center">
              <div
                ref={googleBtnRef}
                className="w-full flex justify-center"
                style={{
                  background: 'var(--modal-surface)',
                  transform:'scale(1.4)' // Scale up so its invisible clickable area exceeds our boundaries
                }}
              />

              {/* Opaque two-layer overlay — covers Google's white button completely */}
              <div
                className="absolute inset-0 pointer-events-none select-none rounded-lg"
                style={{ background: 'var(--modal-surface)' }} // opaque: Google's own text must not show through
              >
                <div
                  className={`w-full h-full flex items-center justify-center gap-3 py-3 text-sm font-medium surface-subtle text-cream transition-opacity rounded-lg ${googleLoading ? 'opacity-60' : ''}`}
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  {googleLoading
                    ? (t.conectando ?? 'Conectando...')
                    : (t.continuarConGoogle ?? 'Continuar con Google')}
                </div>
              </div>
            </div>
          </>
        )}

        {/* Auth gate context hint */}
        {!isForgot && <p className="text-center text-cream/40 text-xs mt-4">
          {isLogin
            ? (t.authHintLogin ?? 'Necesitas cuenta para guardar tus zonas y especies favoritas')
            : (t.authHintRegister ?? 'Registro gratuito · Sin tarjeta de crédito')
          }
        </p>}

        <p className="text-center text-xs mt-2">
          <a href="/privacidad" target="_blank" rel="noopener" className="text-cream/50 underline underline-offset-2 hover:text-cream transition-colors">
            {t.privacy.title}
          </a>
        </p>

        {/* Cookie notice */}
        <p className="text-center text-cream/25 text-xs mt-2">
          🔒 {t.cookieInfo ?? 'Al iniciar sesión guardamos una cookie segura para mantener tu sesión activa.'}
        </p>
      </div>
    </div>
  )
}
