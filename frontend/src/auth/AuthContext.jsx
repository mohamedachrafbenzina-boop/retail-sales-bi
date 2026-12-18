import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiFetch, onUnauthorized, tokenStore } from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // "checking" while we ask the backend whether a saved token is still valid.
  const [status, setStatus] = useState(() => (tokenStore.get() ? 'checking' : 'ready'))

  const logout = useCallback(() => {
    tokenStore.clear()
    setUser(null)
  }, [])

  useEffect(() => onUnauthorized(logout), [logout])

  useEffect(() => {
    if (status !== 'checking') return
    apiFetch('/auth/me')
      .then(setUser)
      .catch(() => tokenStore.clear())
      .finally(() => setStatus('ready'))
  }, [status])

  const login = useCallback(async (username, password) => {
    const result = await apiFetch('/auth/login', { method: 'POST', body: { username, password } })
    tokenStore.set(result.access_token)
    setUser(result.user)
    return result.user
  }, [])

  const value = useMemo(() => ({ user, status, login, logout }), [user, status, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}
