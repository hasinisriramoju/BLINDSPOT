import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  AuthContext,
  type AuthContextValue,
} from '@/context/authContextValue'
import { env } from '@/lib/env'
import {
  extractApiError,
  fetchAuthStatus,
  fetchCurrentUser,
  getStoredAuthToken,
  loginDemoDirector,
  loginLeadership,
  logoutLeadership,
  refreshLeadershipToken,
  setOnSessionExpired,
  setStoredAuthToken,
} from '@/services/api'
import type { AuthUser } from '@/types'

const DEMO_FALLBACK_USER: AuthUser = {
  user_id: 'U-DIR-001',
  name: 'Director of Student Wellbeing',
  role: 'director_of_wellbeing',
  university_id: 'UNI001',
  auth_mode: 'demo',
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [authRequired, setAuthRequired] = useState<boolean>(
    env.authRequiredDefault
  )
  const [allowDemoLogin, setAllowDemoLogin] = useState<boolean>(true)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setOnSessionExpired(() => {
      setUser(null)
      setError('Your leadership session has expired. Please sign in again.')
    })
    return () => setOnSessionExpired(null)
  }, [])

  useEffect(() => {
    let active = true

    async function bootstrapAuth() {
      try {
        const status = await fetchAuthStatus()
        if (!active) return
        setAuthRequired(status.auth_required)
        setAllowDemoLogin(status.allow_demo_login)

        const token = getStoredAuthToken()
        if (token) {
          try {
            const refreshed = await refreshLeadershipToken()
            if (active) {
              setStoredAuthToken(refreshed.access_token)
              setUser(refreshed.user)
            }
          } catch {
            setStoredAuthToken(null)
            if (!status.auth_required && active) {
              const current = await fetchCurrentUser()
              setUser(current)
            }
          }
        } else if (!status.auth_required) {
          const current = await fetchCurrentUser()
          if (active) setUser(current)
        }
      } catch {
        if (!active) return
        if (!env.authRequiredDefault) {
          setUser(DEMO_FALLBACK_USER)
        }
      } finally {
        if (active) setIsLoading(false)
      }
    }

    bootstrapAuth()
    return () => {
      active = false
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    setError(null)
    try {
      const res = await loginLeadership(email, password)
      setStoredAuthToken(res.access_token)
      setUser(res.user)
      return true
    } catch (err) {
      setError(extractApiError(err).detail)
      return false
    }
  }, [])

  const signInDemo = useCallback(async () => {
    setError(null)
    try {
      const res = await loginDemoDirector()
      setStoredAuthToken(res.access_token)
      setUser(res.user)
      return true
    } catch (err) {
      setError(extractApiError(err).detail)
      return false
    }
  }, [])

  const signOut = useCallback(async () => {
    try {
      await logoutLeadership()
    } catch {
      // Stateless logout continues locally
    }
    setStoredAuthToken(null)
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authRequired,
      allowDemoLogin,
      isLoading,
      error,
      signIn,
      signInDemo,
      signOut,
    }),
    [
      user,
      authRequired,
      allowDemoLogin,
      isLoading,
      error,
      signIn,
      signInDemo,
      signOut,
    ]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
