import { createContext } from 'react'
import type { AuthUser } from '@/types'

export interface AuthContextValue {
  user: AuthUser | null
  authRequired: boolean
  allowDemoLogin: boolean
  isLoading: boolean
  error: string | null
  signIn: (email: string, password: string) => Promise<boolean>
  signInDemo: () => Promise<boolean>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
