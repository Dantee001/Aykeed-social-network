import { useState } from 'react'
import { Icon } from '../lib/icons'
import { supabase } from '../lib/supabase'

export type AuthView = 'login' | 'create-account' | 'forgot-password' | 'verify-email'

function AuthBrand() {
  return (
    <div className="auth-brand">
      <span className="brand-mark">A</span>
      <span>AYKEED</span>
    </div>
  )
}

function PasswordField({ label, placeholder = 'Enter your password', autoComplete = 'current-password', value, onChange }: {
  label: string
  placeholder?: string
  autoComplete?: string
  value?: string
  onChange?: (value: string) => void
}) {
  const [visible, setVisible] = useState(false)
  return (
    <label className="auth-field">
      <span>{label}</span>
      <div className="password-input">
        <input
          type={visible ? 'text' : 'password'}
          placeholder={placeholder}
          autoComplete={autoComplete}
          minLength={8}
          required
          value={value}
          onChange={(event) => onChange?.(event.target.value)}
        />
        <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'}>
          <Icon name="eye" size={18} />
        </button>
      </div>
    </label>
  )
}

function AuthDivider() {
  return <div className="auth-divider"><span>or continue with</span></div>
}

function GoogleButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="google-button" onClick={onClick}><span className="google-mark">G</span>Continue with Google</button>
}

export function LoginScreen({ navigateAuth, onAuthenticated, onError }: {
  navigateAuth: (view: AuthView) => void
  onAuthenticated: () => void
  onError: (message: string) => void
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setSubmitting(false)
    if (error) {
      onError(error.message === 'Invalid login credentials' ? 'Incorrect email or password.' : error.message)
      return
    }
    onAuthenticated()
  }

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) onError(error.message)
  }

  return (
    <main className="auth-screen">
      <div className="auth-orbit orbit-one" />
      <div className="auth-orbit orbit-two" />
      <section className="auth-panel">
        <AuthBrand />
        <div className="auth-heading"><p className="eyebrow">WELCOME BACK</p><h1>Reconnect with your world.</h1><p>Sign in to continue conversations, communities, and moments that matter.</p></div>
        <form className="auth-form" onSubmit={submit}>
          <label className="auth-field"><span>Email address</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required /></label>
          <PasswordField label="Password" value={password} onChange={setPassword} />
          <div className="auth-options">
            <label className="check-row"><input type="checkbox" defaultChecked /><span>Remember me</span></label>
            <button type="button" onClick={() => navigateAuth('forgot-password')}>Forgot password?</button>
          </div>
          <button className="auth-primary" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : <>Log in <Icon name="chevron" size={18} /></>}</button>
        </form>
        <AuthDivider />
        <GoogleButton onClick={signInWithGoogle} />
        <p className="auth-switch">New to AYKEED? <button onClick={() => navigateAuth('create-account')}>Create account</button></p>
        <p className="auth-legal">By continuing, you agree to AYKEED’s Terms and Privacy Policy.</p>
      </section>
    </main>
  )
}

export function CreateAccountScreen({ navigateAuth, onRegistered, onError }: {
  navigateAuth: (view: AuthView) => void
  onRegistered: (email: string | null) => void
  onError: (message: string) => void
}) {
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const validate = (): string => {
    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      return 'Username must be 3-20 characters: lowercase letters, numbers or underscores.'
    }
    if (password.length < 8) return 'Password must be at least 8 characters.'
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return 'Password needs at least one letter and one number.'
    }
    if (password !== confirmPassword) return 'Passwords do not match.'
    return ''
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }
    setSubmitting(true)
    setError('')

    const { data: available, error: checkError } = await supabase
      .rpc('check_username_available', { p_username: username })
    if (checkError) {
      setSubmitting(false)
      setError('We could not verify that username. Please try again.')
      return
    }
    if (available === false) {
      setSubmitting(false)
      setError('That username is already taken.')
      return
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim(), username },
        emailRedirectTo: window.location.origin,
      },
    })
    setSubmitting(false)
    if (signUpError) {
      const message = signUpError.message.includes('already registered')
        ? 'An account with this email already exists. Try logging in.'
        : signUpError.message
      setError(message)
      return
    }
    if (data.session) {
      onRegistered(null)
      return
    }
    onRegistered(email.trim())
  }

  const signUpWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) onError(error.message)
  }

  return (
    <main className="auth-screen auth-screen-scroll">
      <section className="auth-panel">
        <AuthBrand />
        <div className="auth-heading compact"><p className="eyebrow">JOIN AYKEED</p><h1>Create your account.</h1><p>Meet people and communities that make every place feel closer.</p></div>
        <form className="auth-form" onSubmit={submit}>
          <label className="auth-field"><span>Full name</span><input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your full name" autoComplete="name" required /></label>
          <label className="auth-field"><span>Username</span><div className="username-input"><b>@</b><input value={username} onChange={(event) => setUsername(event.target.value.toLowerCase())} placeholder="yourname" autoComplete="username" required /></div></label>
          <label className="auth-field"><span>Email address</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required /></label>
          <label className="auth-field"><span>Password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" autoComplete="new-password" minLength={8} required /></label>
          <label className="auth-field"><span>Confirm password</span><input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Repeat your password" autoComplete="new-password" minLength={8} required /></label>
          {error && <p className="auth-error">{error}</p>}
          <label className="check-row terms-row"><input type="checkbox" required /><span>I agree to the <button type="button">Terms and Conditions</button> and Privacy Policy.</span></label>
          <button className="auth-primary" type="submit" disabled={submitting}>{submitting ? 'Creating account…' : <>Create account <Icon name="chevron" size={18} /></>}</button>
        </form>
        <AuthDivider />
        <GoogleButton onClick={signUpWithGoogle} />
        <p className="auth-switch">Already have an account? <button onClick={() => navigateAuth('login')}>Log in</button></p>
      </section>
    </main>
  )
}

export function ForgotPasswordScreen({ navigateAuth }: { navigateAuth: (view: AuthView) => void }) {
  const [sent, setSent] = useState(false)
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/?reset=true`,
    })
    setSubmitting(false)
    if (error) {
      setError(error.message)
      return
    }
    setSent(true)
  }

  return (
    <main className="auth-screen">
      <section className="auth-panel auth-panel-centered">
        <AuthBrand />
        <span className="auth-icon"><Icon name="lock" size={27} /></span>
        <div className="auth-heading centered"><p className="eyebrow">ACCOUNT RECOVERY</p><h1>{sent ? 'Check your inbox.' : 'Forgot your password?'}</h1><p>{sent ? 'We sent a secure reset link to your email address. It may take a minute to arrive.' : 'Enter the email connected to your account and we’ll send you a secure reset link.'}</p></div>
        {!sent ? (
          <form className="auth-form" onSubmit={submit}>
            <label className="auth-field"><span>Email address</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required /></label>
            {error && <p className="auth-error">{error}</p>}
            <button className="auth-primary" type="submit" disabled={submitting}>{submitting ? 'Sending…' : <>Send reset link <Icon name="send" size={17} /></>}</button>
          </form>
        ) : <button className="auth-primary" onClick={() => navigateAuth('login')}>Continue to login <Icon name="chevron" size={18} /></button>}
        <button className="back-to-login" onClick={() => navigateAuth('login')}><Icon name="back" size={17} /> Back to login</button>
      </section>
    </main>
  )
}

export function VerifyEmailScreen({ email, navigateAuth, onResend }: { email: string; navigateAuth: (view: AuthView) => void; onResend: () => Promise<string | null> }) {
  const [resent, setResent] = useState(false)
  const [error, setError] = useState('')
  const resend = async () => {
    const result = await onResend()
    if (result) {
      setError(result)
      return
    }
    setResent(true)
  }
  return (
    <main className="auth-screen">
      <section className="auth-panel auth-panel-centered">
        <AuthBrand />
        <span className="auth-icon verification-icon"><Icon name="send" size={27} /></span>
        <div className="auth-heading centered"><p className="eyebrow">ONE LAST STEP</p><h1>Verify your email.</h1><p>We sent a verification link to</p><strong className="verified-address">{email || 'your email address'}</strong><p>Open the link in the email to activate your AYKEED account.</p></div>
        <button className="auth-primary" onClick={() => navigateAuth('login')}>Continue to login <Icon name="chevron" size={18} /></button>
        <button className="resend-button" onClick={resend}>{resent ? <><Icon name="check" size={17} /> Email sent again</> : 'Resend verification email'}</button>
        {error && <p className="auth-error">{error}</p>}
        <p className="auth-help">Wrong email? <button onClick={() => navigateAuth('create-account')}>Change it</button></p>
      </section>
    </main>
  )
}
