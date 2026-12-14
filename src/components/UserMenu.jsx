import { cloneElement, useEffect, useId, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../contexts/AppContext'
import { Palette, ShieldCheck } from 'lucide-react'
import { IC } from '../lib/helpers'

// Avatar button on the right of the header (from md up), with a dropdown. On mobile and in the floating menu the same
// entries (AccountItems) go under the sections:
//   signed in  → Perfil · Generador de imágenes · Sistema de diseño (admins only) · Cerrar sesión
//   guest      → Perfil · Iniciar sesión (opens AuthModal)
// Replaces the old Público/Admin toggle: admins reach the generator from here.

const ITEM_CLASS =
  'nav-item w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-left transition-all'

// A row of the mobile and floating menus: the sections and the account's entries share it
export const MENU_ROW =
  'nav-item relative flex w-full shrink-0 items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-left transition-all'

function initialsOf(user) {
  if (!user) return null
  if (user.first_name && user.last_name) return `${user.first_name[0]}${user.last_name[0]}`.toUpperCase()
  if (user.first_name) return user.first_name[0].toUpperCase()
  return null
}

/**
 * The account's entries, shared by the avatar menu and the mobile and floating menus. `onDone` closes the menu.
 * `rows`: laid out like the sections above them; without it, the avatar's compact dropdown.
 */
export function AccountItems({ onDone, rows = false }) {
  const { t, user, isAuthenticated, logout, setAuthModal } = useApp()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [signingOut, setSigningOut] = useState(false)
  const isAdmin = user?.role === 'admin'
  const onUserPage = pathname === '/perfil' || pathname.startsWith('/admin')
  const itemClass = rows ? MENU_ROW : ITEM_CLASS
  // The entry of the page you are on is marked, like the sections' row
  const linkClass = ({ isActive }) => `${itemClass}${isActive ? ' nav-item--active' : ''}`

  const handleLogin = () => {
    onDone()
    setAuthModal('login')
  }

  const handleLogout = async () => {
    setSigningOut(true)
    try {
      await logout()
      if (onUserPage) navigate('/')
    } finally {
      setSigningOut(false)
      onDone()
    }
  }

  return (
    <>
      {isAuthenticated && user?.email && (
        <p className={`${rows ? 'px-4 py-2' : 'px-3 py-2 border-b border-white/[0.06] mb-1'} text-xs text-cream/60 truncate`} title={user.email}>
          {user.email}
        </p>
      )}

      <NavLink to="/perfil" role="menuitem" onClick={onDone} className={linkClass}>
        {IC.user} {t.profile}
      </NavLink>

      {isAuthenticated && isAdmin && (
        <NavLink to="/admin/generator" role="menuitem" onClick={onDone} className={linkClass}>
          {cloneElement(IC.wand, { className: 'w-5 h-5' })} {t.imageGenerator ?? 'Generador de imágenes'}
        </NavLink>
      )}

      {isAuthenticated && isAdmin && (
        <NavLink to="/admin/design-system" role="menuitem" onClick={onDone} className={linkClass}>
          <Palette className="w-5 h-5" aria-hidden="true" /> {t.designSystem ?? 'Sistema de diseño'}
        </NavLink>
      )}

      <NavLink to="/privacidad" role="menuitem" onClick={onDone} className={linkClass}>
        <ShieldCheck className="w-5 h-5" aria-hidden="true" /> {t.privacyLink}
      </NavLink>

      {isAuthenticated ? (
        <button type="button" role="menuitem" onClick={handleLogout} disabled={signingOut} className={`${itemClass} disabled:opacity-60`}>
          {IC.logout} {t.cerrarSesion ?? 'Cerrar sesión'}
        </button>
      ) : (
        <button type="button" role="menuitem" onClick={handleLogin} className={itemClass}>
          {IC.login} {t.iniciarSesion ?? 'Iniciar sesión'}
        </button>
      )}
    </>
  )
}

export default function UserMenu({ onOpen }) {
  const { t, user } = useApp()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const buttonRef = useRef(null)
  const menuId = useId()

  const onUserPage = pathname === '/perfil' || pathname.startsWith('/admin')
  const initials = initialsOf(user)
  const label = t.userMenu ?? 'Menú de usuario'

  // Closes on navigation, outside press and Esc (focus goes back to the button).
  useEffect(() => { setOpen(false) }, [pathname])

  useEffect(() => {
    if (!open) return
    const onPointerDown = e => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false)
    }
    const onKeyDown = e => {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  // On open, focus the first item so the menu is usable from the keyboard.
  useEffect(() => {
    if (open) rootRef.current?.querySelector('[role="menuitem"]')?.focus()
  }, [open])

  const onMenuKeyDown = e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const items = [...rootRef.current.querySelectorAll('[role="menuitem"]')]
    if (!items.length) return
    e.preventDefault()
    const i = items.indexOf(document.activeElement)
    const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length
    items[next].focus()
  }

  const toggle = () => {
    if (!open) onOpen?.()
    setOpen(o => !o)
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className={`nav-item flex items-center justify-center w-10 h-10 rounded-full transition-all duration-200${onUserPage || open ? ' nav-item--active' : ''}`}>
        {initials
          ? <span className="font-display font-bold text-sm">{initials}</span>
          : IC.user}
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          className="user-dropdown glass-olive-92 absolute right-0 top-full mt-2 w-60 p-1.5 rounded-xl border border-white/10 shadow-xl anim-up z-50">
          <AccountItems onDone={() => setOpen(false)} />
        </div>
      )}
    </div>
  )
}
