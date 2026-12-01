import { createContext } from 'react'
import type { User } from 'firebase/auth'
import type { OrganizationMembership, UserProfile } from '../../types/auth'

export type AuthStatus =
  | 'unconfigured'
  | 'loading'
  | 'signed_out'
  | 'no_profile'
  | 'pending'
  | 'ready'
  | 'platform_admin'
  | 'error'

export interface AuthContextValue {
  user: User | null
  profile: UserProfile | null
  membership: OrganizationMembership | null
  status: AuthStatus
  error: string | null
  signInWithEmail: (email: string, password: string) => Promise<void>
  signInWithGoogle: () => Promise<void>
  bootstrapPlatformAdmin: (bootstrapToken: string) => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
