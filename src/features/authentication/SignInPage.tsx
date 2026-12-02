import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import {
  Activity,
  AlertCircle,
  Eye,
  EyeOff,
  Fingerprint,
  Landmark,
  LockKeyhole,
  Mail,
} from 'lucide-react'
import { firebaseConfigured } from '../../lib/firebase/client'
import { useAuth } from './useAuth'

export function SignInPage() {
  const { status, signInWithEmail, signInWithGoogle } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Any authenticated state belongs on the protected route: it will show the
  // correct workspace or the access/activation screen for pending accounts.
  if (!['unconfigured', 'loading', 'signed_out'].includes(status)) {
    return <Navigate to="/app" replace />
  }

  async function handleEmailSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)

    try {
      await signInWithEmail(email.trim(), password)
    } catch {
      setError('Sign-in failed. Check your credentials and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleGoogleSignIn() {
    setError('')
    setBusy(true)

    try {
      await signInWithGoogle()
    } catch (error: unknown) {
      const errorCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String(error.code)
          : 'unknown'

      console.error('Google sign-in failed:', errorCode)
      setError(`Google sign-in failed (${errorCode}). Please try again.`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-brand-panel">
        <div className="brand-lockup">
          <div className="brand-symbol"><Landmark size={25} /></div>
          <div>
            <strong>CIVIC OBSERVE</strong>
            <span>PUBLIC PARTICIPATION INTELLIGENCE</span>
          </div>
        </div>

        <div className="brand-message">
          <span className="eyebrow">OBSERVE · DOCUMENT · ACCOUNT</span>
          <h1>Evidence for stronger public participation.</h1>
          <p>
            A secure workspace for field observation, institutional
            accountability and evidence-based reporting.
          </p>
          <div className="brand-proof">
            <span><Fingerprint size={17} /> Controlled access</span>
            <span><Activity size={17} /> Structured field evidence</span>
            <span><LockKeyhole size={17} /> Organization-scoped workspace</span>
          </div>
        </div>

        <div className="brand-footer">
          Independent platform · Configurable for authorized organizations
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-form-wrap">
          <div className="mobile-brand">
            <div className="brand-symbol"><Landmark size={22} /></div>
            <strong>CIVIC OBSERVE</strong>
          </div>

          <span className="eyebrow">SECURE WORKSPACE</span>
          <h2>Welcome back</h2>
          <p className="muted">Sign in using your authorized account.</p>

          {!firebaseConfigured && (
            <div className="notice notice-warning">
              <AlertCircle size={18} />
              <div>
                <strong>Firebase setup required</strong>
                <p>
                  Authentication will become available after the Firebase
                  environment configuration is added.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="notice notice-error">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <button
            className="google-button"
            type="button"
            onClick={handleGoogleSignIn}
            disabled={!firebaseConfigured || busy}
          >
            <span className="google-g">G</span>
            Continue with Google
          </button>

          <div className="form-divider"><span>OR CONTINUE WITH EMAIL</span></div>

          <form onSubmit={handleEmailSignIn} className="sign-in-form">
            <label htmlFor="email">Email address</label>
            <div className="input-wrap">
              <Mail size={18} />
              <input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="name@organization.org"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <label htmlFor="password">Password</label>
            <div className="input-wrap">
              <LockKeyhole size={18} />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button
                className="password-toggle"
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((current) => !current)}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            <button
              className="primary-button"
              type="submit"
              disabled={!firebaseConfigured || busy}
            >
              {busy ? 'Signing in...' : 'Sign in securely'}
            </button>
          </form>

          <p className="auth-security">
            <LockKeyhole size={14} />
            Your access is verified through platform permissions or an active organisation membership.
          </p>

          <p className="auth-legal">
            Authorized access only. Activity may be recorded for security
            and accountability.
          </p>
        </div>
      </section>
    </main>
  )
}

export function AccessPendingPage() {
  const { status, error, signOut, user } = useAuth()
  const isNominatedOwner = user?.email?.trim().toLowerCase() === 'empoweringcommunities@gmail.com'
  const isPlatformSetupIssue = Boolean(
    isNominatedOwner && status !== 'platform_admin',
  )

  return (
    <main className="pending-page">
      <div className="pending-card">
        <div className="pending-icon"><LockKeyhole size={25} /></div>
        <span className="eyebrow">ACCESS CONTROL</span>
        <h1>
          {isPlatformSetupIssue
            ? 'Platform administrator access not confirmed'
            : status === 'no_profile'
              ? 'Organisation access not provisioned'
              : status === 'error'
                ? 'Access verification failed'
                : 'Membership pending'}
        </h1>
        <p>
          {error ?? (isPlatformSetupIssue
            ? 'Your sign-in is valid, but the preview has not yet confirmed the nominated platform-owner permission. This is a platform deployment issue, not a requirement to join an organisation.'
            : 'Your account does not currently have an active organisation membership. Contact your organisation administrator.')}
        </p>
        {isPlatformSetupIssue && (
          <div className="notice notice-warning">
            <AlertCircle size={18} />
            <span>Owner account diagnostics: {user?.email ?? 'email unavailable'} · Firebase email verified: {user?.emailVerified ? 'yes' : 'no'} · Access state: {status}. If the API rejected the ID token, the reason is shown above. The branch already contains verified-owner Firestore rules; the live Firebase rules must match them.</span>
          </div>
        )}
        <button className="primary-button" onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
    </main>
  )
}
