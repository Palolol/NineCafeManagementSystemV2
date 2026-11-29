import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authApi } from '../api/endpoints'
import { clearSession, loadSession, saveSession } from '../api/session'

const AuthContext = createContext(null)

/**
 * Provides JWT session state, permission checks, and auth actions to the React tree.
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => loadSession())

  const isAuthenticated = Boolean(session?.token)
  const user = session?.user ?? null
  const isAdmin = (user?.role || '').toLowerCase() === 'admin'

  const can = useCallback(
    (perm) => {
      if (!perm || isAdmin) return true
      const target = String(perm).toLowerCase()
      return (user?.permissions || []).some((p) => String(p).toLowerCase() === target)
    },
    [isAdmin, user]
  )

  const login = useCallback(async (username, password) => {
    const data = await authApi.login(username, password)
    const { token, ...profile } = data
    const next = { token, user: profile }
    saveSession(next)
    setSession(next)
    return next
  }, [])

  const clear = useCallback(() => {
    clearSession()
    setSession(null)
  }, [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      /* token may already be invalid */
    }
    clear()
  }, [clear])

  // Clear local state if the API client detects an expired or revoked token (HTTP 401).
  useEffect(() => {
    const onUnauthorized = () => clear()
    window.addEventListener('ncms:unauthorized', onUnauthorized)
    return () => window.removeEventListener('ncms:unauthorized', onUnauthorized)
  }, [clear])

  const value = useMemo(
    () => ({ session, isAuthenticated, user, isAdmin, can, login, logout, clear }),
    [session, isAuthenticated, user, isAdmin, can, login, logout, clear]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
