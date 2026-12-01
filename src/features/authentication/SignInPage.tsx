import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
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

          <p className="preview-entry-link"><Link to="/preview">Explore the public dashboard preview <span>→</span></Link></p>

          <p className="auth-security">
            <LockKeyhole size={14} />
            Your access is determined by your organization membership.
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
  const { status, error, signOut, user, bootstrapPlatformAdmin } = useAuth()
  const [bootstrapToken, setBootstrapToken] = useState('')
  const [bootstrapBusy, setBootstrapBusy] = useState(false)
  const [bootstrapError, setBootstrapError] = useState('')
  const [bootstrapSuccess, setBootstrapSuccess] = useState(false)

  async function handlePlatformActivation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBootstrapBusy(true)
    setBootstrapError('')
    try {
      if (!user?.emailVerified) {
        throw new Error('Verify the nominated administrator email before activation.')
      }
      await bootstrapPlatformAdmin(bootstrapToken)
      setBootstrapSuccess(true)
      setBootstrapToken('')
    } catch (activationError: unknown) {
      const code = typeof activationError === 'object' && activationError !== null && 'code' in activationError
        ? String(activationError.code)
        : 'activation-failed'
      console.error('Platform administrator activation failed:', code)
      setBootstrapError(activationError instanceof Error ? activationError.message : 'Activation failed. Verify the nominated account and try again.')
    } finally {
      setBootstrapBusy(false)
    }
  }

  return (
    <main className="pending-page">
      <div className="pending-card">
        <div className="pending-icon"><LockKeyhole size={25} /></div>
        <span className="eyebrow">ACCESS CONTROL</span>
        <h1>
          {status === 'no_profile'
            ? 'Organization access not provisioned'
            : status === 'error'
              ? 'Access verification failed'
              : 'Membership pending'}
        </h1>
        <p>
          {error ??
            'Your account does not currently have an active organization membership. Contact your organization administrator.'}
        </p>
        {(status === 'no_profile' || status === 'pending') && (
          <section className="platform-activation">
            <h2>First platform administrator?</h2>
            <p>Only the owner-nominated, email-verified account can use the one-time activation credential supplied out of band.</p>
            {bootstrapError && <div className="notice notice-error">{bootstrapError}</div>}
            {bootstrapSuccess && <div className="notice notice-warning">Activation submitted. Your secure session is refreshing; if access does not update, sign out and sign in again.</div>}
            <form onSubmit={handlePlatformActivation} className="sign-in-form">
              <label htmlFor="platform-bootstrap-token">One-time activation credential</label>
              <input
                id="platform-bootstrap-token"
                type="password"
                autoComplete="off"
                value={bootstrapToken}
                onChange={(event) => setBootstrapToken(event.target.value)}
                minLength={32}
                required
              />
              <button className="primary-button" type="submit" disabled={bootstrapBusy || bootstrapToken.length < 32 || !user?.emailVerified}>
                {bootstrapBusy ? 'Activating...' : 'Activate platform administrator'}
              </button>
              {!user?.emailVerified && <small>Verify your email address before attempting activation.</small>}
            </form>
          </section>
        )}
        <button className="primary-button" onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
    </main>
  )
}
