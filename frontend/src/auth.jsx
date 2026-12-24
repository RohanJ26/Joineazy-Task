import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, clearToken, getToken, setToken, setUnauthorizedHandler } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearToken()
      setUser(null)
    })
    return () => setUnauthorizedHandler(() => {})
  }, [])

  useEffect(() => {
    if (!getToken()) {
      setReady(true)
      return
    }
    api('/api/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => {
        clearToken()
        setUser(null)
      })
      .finally(() => setReady(true))
  }, [])

  const login = useCallback(async (credentials) => {
    const data = await api('/api/auth/login', { method: 'POST', body: credentials, token: null })
    setToken(data.token)
    setUser(data.user)
    return data
  }, [])

  const register = useCallback(async (input) => {
    const data = await api('/api/auth/register', { method: 'POST', body: input, token: null })
    setToken(data.token)
    setUser(data.user)
    return data
  }, [])

  const logout = useCallback(() => {
    clearToken()
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, ready, login, register, logout }),
    [user, ready, login, register, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
