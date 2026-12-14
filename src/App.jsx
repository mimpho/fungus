import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect, lazy, Suspense } from 'react'
import AdminGuard from './components/auth/AdminGuard'

import Zones       from './pages/Zones'
import Species     from './pages/Species'
import Family      from './pages/Family'
import Articles    from './pages/Articles'
import Profile     from './pages/Profile'
import VerifyEmail from './pages/VerifyEmail'
import ResetPassword from './pages/ResetPassword'
import NotFound from './pages/NotFound'
import Privacy from './pages/Privacy'
import Layout          from './components/Layout'
import { ModalRenderer } from './components/modals/ModalRenderer'
import { BackCloseProvider } from './hooks/useBackClose'

// AdminGeneratorHub = galería + modal especie + generador simplificado (v5.4)
const AdminGeneratorHub = lazy(() => import('./pages/AdminGeneratorHub'))

// Página del sistema de diseño (solo admin): paleta, tokens, componentes reales y contraste
const AdminDesignSystem = lazy(() => import('./pages/AdminDesignSystem'))

// Observatorio: carga bajo demanda (mapa y servicio propios, no pesan en el resto de páginas)
const Observatory = lazy(() => import('./pages/Observatory'))

// Scroll to top on page navigation — EXCEPTO rutas de modal.
// Las rutas de modal (con segundo segmento) son /zonas/:id, /especies/:id,
// /familia/:slug, /micologia/:slug. Abrir un modal no debe resetear el scroll:
// la página de fondo debe mantenerse exactamente donde estaba.
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    const segments = pathname.split('/').filter(Boolean)
    const isModalRoute = segments.length > 1  // tiene slug → es una ruta de detalle/modal
    if (!isModalRoute) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

export default function App() {
  return (
    <BackCloseProvider>
      <ScrollToTop />
      <ModalRenderer />
      <Routes>
        <Route element={<Layout />}>
          {/* There is no home page: the Observatory is where the site starts */}
          <Route index                  element={<Navigate to="/observatorio" replace />} />
          <Route path="zonas"           element={<Zones />} />
          <Route path="zonas/:id"       element={<Zones />} />
          <Route path="especies"        element={<Species />} />
          <Route path="especies/:id"    element={<Species />} />
          <Route path="familia/:slug"   element={<Family />} />
          <Route path="micologia"       element={<Articles />} />
          <Route path="micologia/:slug" element={<Articles />} />
          <Route path="observatorio" element={
            <Suspense fallback={<div className="min-h-[40vh] flex items-center justify-center"><div className="w-8 h-8 border-2 border-[var(--color-green-f)] border-t-transparent rounded-full animate-spin" /></div>}>
              <Observatory />
            </Suspense>
          } />
          <Route path="privacidad"      element={<Privacy />} />
          <Route path="perfil"          element={<Profile />} />
          <Route path="verificar-email" element={<VerifyEmail />} />
          <Route path="restablecer-contrasena" element={<ResetPassword />} />
          {/* /admin/generator = hub galería-first (v5.4): galería → modal → generador */}
          <Route path="admin/generator" element={
            <AdminGuard>
              <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-8 h-8 border-2 border-[var(--color-green-f)] border-t-transparent rounded-full animate-spin" /></div>}>
                <AdminGeneratorHub />
              </Suspense>
            </AdminGuard>
          } />
          <Route path="admin/design-system" element={
            <AdminGuard>
              <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-8 h-8 border-2 border-[var(--color-green-f)] border-t-transparent rounded-full animate-spin" /></div>}>
                <AdminDesignSystem />
              </Suspense>
            </AdminGuard>
          } />
          {/* /admin/gallery → redirige al hub unificado */}
          <Route path="admin/gallery" element={<Navigate to="/admin/generator" replace />} />
          <Route path="*"               element={<NotFound />} />
        </Route>
      </Routes>
    </BackCloseProvider>
  )
}
