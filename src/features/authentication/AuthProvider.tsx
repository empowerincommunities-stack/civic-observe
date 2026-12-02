import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  GoogleAuthProvider,
  getIdTokenResult,
  getRedirectResult,
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db, firebaseConfigured } from '../../lib/firebase/client'
import type { OrganizationMembership, UserProfile } from '../../types/auth'
import { AuthContext, type AuthContextValue, type AuthStatus } from './AuthContext'
import { resolveAuthStatus } from './authState'

function firebaseErrorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String(error.code)
    : 'unknown'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const firebaseAuth = auth
  const firestore = db

  const [user, setUser] = useState<AuthContextValue['user']>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [status, setStatus] = useState<AuthStatus>(
    firebaseConfigured ? 'loading' : 'unconfigured',
  )
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!firebaseAuth || !firestore) return

    let active = true
    let authStateVersion = 0

    // Resolve errors from a previous redirect-based Google sign-in.
    void getRedirectResult(firebaseAuth).catch((redirectError: unknown) => {
      if (!active) return
      const code = firebaseErrorCode(redirectError)
      console.error('Google redirect sign-in failed:', code)
      setError(`Google sign-in could not be completed (${code}).`)
    })

    const unsubscribe = onIdTokenChanged(firebaseAuth, async (firebaseUser) => {
      const requestVersion = ++authStateVersion
      if (!active) return

      setUser(firebaseUser)
      setProfile(null)
      setError(null)

      if (!firebaseUser) {
        setStatus('signed_out')
        return
      }

      setStatus('loading')

      try {
        const idToken = await firebaseUser.getIdToken()
        const [tokenResult, platformAccess] = await Promise.all([
          getIdTokenResult(firebaseUser),
          fetch('/api/platform/access', {
            headers: { authorization: `Bearer ${idToken}` },
          }).then(async (response) => {
            const result = await response.json() as { platformAdmin?: boolean; reason?: string };
            return { ...result, httpStatus: response.status };
          }).catch(() => ({
            platformAdmin: false,
            reason: 'platform_access_endpoint_unreachable',
            httpStatus: 0,
          })),
        ])

        if (!active || requestVersion !== authStateVersion) return

        const platformSuperAdmin =
          tokenResult.claims.platformSuperAdmin === true
          || platformAccess.platformAdmin === true

        // Platform authority is independent of tenant provisioning. Resolve it
        // before reading the organisation profile so Firestore profile rules or
        // a missing membership cannot block the nominated platform owner.
        if (platformSuperAdmin) {
          setError(null)
          setProfile(null)
          setStatus('platform_admin')
          return
        }

        if (platformAccess.reason) {
          setError(`Platform access check: ${platformAccess.reason} (HTTP ${platformAccess.httpStatus ?? 'unknown'}).`)
        }

        const profileSnapshot = await getDoc(doc(firestore, 'users', firebaseUser.uid))
        if (!active || requestVersion !== authStateVersion) return

        const userProfile = profileSnapshot.exists()
          ? profileSnapshot.data() as UserProfile
          : null

        setProfile(userProfile)

        const hasActiveMembership = userProfile?.memberships?.some(
          (membership) => membership.status === 'active',
        ) ?? false

        setStatus(resolveAuthStatus({
          platformSuperAdmin: false,
          profileExists: profileSnapshot.exists(),
          hasActiveMembership,
        }))
      } catch (verificationError: unknown) {
        if (!active || requestVersion !== authStateVersion) return

        const code = firebaseErrorCode(verificationError)
        console.error('Access verification failed:', code)
        setError(`We could not verify your access (${code}).`)
        setStatus('error')
      }
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [firebaseAuth, firestore])

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      if (!firebaseAuth) {
        throw new Error('Firebase Authentication is not configured.')
      }
      await signInWithEmailAndPassword(firebaseAuth, email, password)
    },
    [firebaseAuth],
  )

  const signInWithGoogle = useCallback(async () => {
    if (!firebaseAuth) {
      throw new Error('Firebase Authentication is not configured.')
    }

    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })

    try {
      await signInWithPopup(firebaseAuth, provider)
    } catch (error: unknown) {
      const code = firebaseErrorCode(error)
      const redirectFallbackCodes = new Set([
        'auth/popup-blocked',
        'auth/operation-not-supported-in-this-environment',
        'auth/web-storage-unsupported',
      ])

      if (!redirectFallbackCodes.has(code)) throw error

      await signInWithRedirect(firebaseAuth, provider)
    }
  }, [firebaseAuth])

  const signOut = useCallback(async () => {
    if (!firebaseAuth) return
    await firebaseSignOut(firebaseAuth)
  }, [firebaseAuth])

  const membership = useMemo(
    () =>
      profile?.memberships?.find(
        (item: OrganizationMembership) => item.status === 'active',
      ) ?? null,
    [profile],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      membership,
      status,
      error,
      signInWithEmail,
      signInWithGoogle,
      signOut,
    }),
    [
      user,
      profile,
      membership,
      status,
      error,
      signInWithEmail,
      signInWithGoogle,
      signOut,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
