import React from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { AppProvider } from './contexts/AppContext'
import App from './App'
import { ErrorScreen } from './components/errors/ErrorScreen'
import './styles.css'
import 'leaflet/dist/leaflet.css'

// createBrowserRouter (data router) is required for useBlocker to work in
// ImageGenerator — it cannot be used with the legacy BrowserRouter component.
// App.jsx keeps its <Routes>/<Route> tree unchanged; the catch-all path="*"
// lets the inner <Routes> handle all route matching as before.
const router = createBrowserRouter([
  {
    path: '*',
    // A crash outside a page (the page's own ones are caught in Layout), instead of the router's plain default
    errorElement: <ErrorScreen />,
    element: (
      <AppProvider>
        <App />
      </AppProvider>
    ),
  },
])

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
)

// The offline page (public/sw.js). Only in the built app: in development it would get in the way of the reloads
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
