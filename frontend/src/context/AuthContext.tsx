import { createContext, useContext, useState, type ReactNode } from 'react'
import { api } from '../lib/api'
import type { LoginResponse, UserRole } from '../types/api'

interface AuthContextValue {
  user: LoginResponse | null
  switching: boolean
  login: (username: string, password: string) => Promise<LoginResponse>
  quickSwitchRole: (targetRole: UserRole) => Promise<LoginResponse>
  logout: () => void
}

const STORAGE_KEY = 'sr_erp_auth_user'

const AuthContext = createContext<AuthContextValue | null>(null)

function loadStoredUser(): LoginResponse | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as LoginResponse) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<LoginResponse | null>(loadStoredUser)
  const [switching, setSwitching] = useState(false)

  const login = async (username: string, password: string): Promise<LoginResponse> => {
    const res = await api.login({ username, password })
    setUser(res)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(res))
    return res
  }

  const quickSwitchRole = async (targetRole: UserRole): Promise<LoginResponse> => {
    setSwitching(true)
    try {
      const creds =
        targetRole === 'INTERNAL'
          ? { username: 'admin', password: '123' }
          : { username: 'distributor', password: '123' }
      return await login(creds.username, creds.password)
    } finally {
      setSwitching(false)
    }
  }

  const logout = () => {
    setUser(null)
    localStorage.removeItem(STORAGE_KEY)
  }

  return (
    <AuthContext.Provider value={{ user, switching, login, quickSwitchRole, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider')
  return ctx
}
