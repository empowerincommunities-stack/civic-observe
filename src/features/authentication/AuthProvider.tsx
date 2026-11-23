import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db, firebaseConfigured } from '../../lib/firebase/client'
import type { OrganizationMembership, UserProfile } from '../../types/auth'
import { AuthContext, type AuthContextValue, type AuthStatus } from './AuthContext'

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

    const unsubscribe = onAuthStateChanged(firebaseAuth, async (firebaseUser) => {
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
        const profileSnapshot = await getDoc(
          doc(firestore!, 'users', firebaseUser.uid),
        )

        if (!active) return

        if (!profileSnapshot.exists()) {
          setStatus('no_profile')
          return
        }

        const userProfile = profileSnapshot.data() as UserProfile
        setProfile(userProfile)

        const hasActiveMembership = userProfile.memberships?.some(
          (membership) => membership.status === 'active',
        )

        setStatus(hasActiveMembership ? 'ready' : 'pending')
      } catch (error: unknown) {
        if (!active) return

        const errorCode =
          typeof error === 'object' && error !== null && 'code' in error
            ? String(error.code)
            : 'unknown'

        console.error('Organization access verification failed:', errorCode)
        setError(`We could not verify your organization access (${errorCode}).`)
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

    await signInWithPopup(firebaseAuth, new GoogleAuthProvider())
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
