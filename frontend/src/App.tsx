import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { AuthProvider, useAuth } from './context/AuthContext'
import { CommandCenterPage } from './pages/CommandCenterPage'
import { FinancePage } from './pages/FinancePage'
import { LoginPage } from './pages/LoginPage'
import { MitraPortalPage } from './pages/MitraPortalPage'
import { SmartPosPage } from './pages/SmartPosPage'
import { VerificationPage } from './pages/VerificationPage'
import { WarehouseMapPage } from './pages/WarehouseMapPage'
import type { UserRole } from './types/api'

function ProtectedRoute({
  children,
  allowedRole,
}: {
  children: React.ReactNode
  allowedRole?: UserRole
}) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (allowedRole && user.role !== allowedRole) {
    return <Navigate to={user.role === 'INTERNAL' ? '/' : '/mitra'} replace />
  }
  return <>{children}</>
}

function AppRoutes() {
  const { user } = useAuth()
  return (
    <Routes>
      <Route
        path="/login"
        element={
          user ? (
            <Navigate to={user.role === 'INTERNAL' ? '/' : '/mitra'} replace />
          ) : (
            <LoginPage />
          )
        }
      />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route
          path="/"
          element={
            <ProtectedRoute allowedRole="INTERNAL">
              <CommandCenterPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pos"
          element={
            <ProtectedRoute allowedRole="INTERNAL">
              <SmartPosPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/peta"
          element={
            <ProtectedRoute allowedRole="INTERNAL">
              <WarehouseMapPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/keuangan"
          element={
            <ProtectedRoute allowedRole="INTERNAL">
              <FinancePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/verifikasi"
          element={
            <ProtectedRoute allowedRole="INTERNAL">
              <VerificationPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/mitra"
          element={
            <ProtectedRoute allowedRole="MITRA">
              <MitraPortalPage />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to={user ? (user.role === 'INTERNAL' ? '/' : '/mitra') : '/login'} replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}
