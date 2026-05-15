import React, { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { Activity } from 'lucide-react'

import apiClient from './api/apiClient'
import useStore from './store/useStore'
import Landing from './pages/Landing'
import Auth from './pages/Auth'
import Dashboard from './pages/Dashboard'
import TriageChat from './pages/TriageChat'
import Result from './pages/Result'
import CommunityWorker from './pages/CommunityWorker'
import OfflineBanner from './components/OfflineBanner'
import RuralModeToggle from './components/RuralModeToggle'

const LoadingGate = () => (
  <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,_rgba(14,165,233,0.12),_transparent_40%),linear-gradient(180deg,_#f8fafc,_#eef2ff)]">
    <div className="flex items-center gap-3 rounded-full border border-slate-200 bg-white px-5 py-3 shadow-xl">
      <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-950" />
      <span className="text-sm font-medium text-slate-700">Loading MediFirst...</span>
    </div>
  </div>
)

const ProtectedRoute = ({ children, ready }) => {
  const location = useLocation()
  const token = useStore((state) => state.token)

  if (!ready) {
    return <LoadingGate />
  }

  if (!token) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />
  }

  return children
}

const AppRoutes = ({ authReady }) => (
  <Routes>
    <Route path="/" element={<Landing />} />
    <Route path="/auth" element={<Auth />} />
    <Route
      path="/dashboard"
      element={
        <ProtectedRoute ready={authReady}>
          <Dashboard />
        </ProtectedRoute>
      }
    />
    <Route
      path="/chat"
      element={
        <ProtectedRoute ready={authReady}>
          <TriageChat />
        </ProtectedRoute>
      }
    />
    <Route
      path="/result/:sessionId?"
      element={
        <ProtectedRoute ready={authReady}>
          <Result />
        </ProtectedRoute>
      }
    />
    <Route
      path="/worker"
      element={
        <ProtectedRoute ready={authReady}>
          <CommunityWorker />
        </ProtectedRoute>
      }
    />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
)

const App = () => {
  const { setAuth, clearAuth, setOffline, syncPendingSubmissions, isRuralMode } = useStore()
  const pendingCount = useStore((state) => state.pendingSubmissions.length)
  const [authReady, setAuthReady] = useState(false)

  useEffect(() => {
    const handleOnline = () => {
      setOffline(false)
      if (useStore.getState().pendingSubmissions.length) {
        syncPendingSubmissions().catch(() => {})
      }
    }

    const handleOffline = () => setOffline(true)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    setOffline(!navigator.onLine)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [setOffline, syncPendingSubmissions])

  useEffect(() => {
    let mounted = true

    const bootstrap = async () => {
      try {
        localStorage.removeItem('medifirst_api_url')

        const token = localStorage.getItem('medifirst_token')
        if (!token) {
          if (mounted) {
            setAuthReady(true)
          }
          return
        }

        const response = await apiClient.get('/auth/me')
        if (mounted) {
          setAuth({ user: response.data.user, token })
        }
      } catch {
        if (mounted) {
          clearAuth()
        }
      } finally {
        if (mounted) {
          setAuthReady(true)
        }
      }
    }

    bootstrap()

    return () => {
      mounted = false
    }
  }, [clearAuth, setAuth])

  useEffect(() => {
    if (!authReady || !navigator.onLine || !pendingCount) {
      return
    }

    syncPendingSubmissions().catch(() => {})
  }, [authReady, pendingCount, syncPendingSubmissions])

  if (!authReady) {
    return <LoadingGate />
  }

  return (
    <BrowserRouter>
      <div className={`${isRuralMode ? 'rural-mode' : ''} min-h-screen bg-slate-50 text-slate-900`}>
        <OfflineBanner />
        <AppRoutes authReady={authReady} />
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              borderRadius: '16px',
              background: '#0f172a',
              color: '#fff',
            },
          }}
        />
        <RuralModeToggle />
      </div>
    </BrowserRouter>
  )
}

export default App
