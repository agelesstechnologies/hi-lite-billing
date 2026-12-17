import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import Logo from '../components/Logo'
import video from '../assets/Ageless_Roller_Coaster_Loop.mp4'

export default function Login() {
  const { user, login } = useAuth()
  const [form, setForm] = useState({ login: '', password: '' })
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [help, setHelp] = useState(false)
  const [demos, setDemos] = useState([])
  const loginRef = useRef(null)
  const signInRef = useRef(null)

  useEffect(() => {
    loginRef.current?.focus()
    api('/demo-logins').then(setDemos).catch(() => {})
  }, [])

  // Every sign-in lands on the dashboard.
  if (user) return <Navigate to="/" replace />

  const submit = async (e) => {
    e.preventDefault()
    const creds = form
    if (!creds.login.trim() || !creds.password) {
      setError('Enter your phone or email and password.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await login(creds.login, creds.password)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  // Demo buttons only fill in the form; signing in always needs the Sign in button.
  const fillDemo = (d) => {
    setForm({ login: d.login, password: d.password })
    setError('')
    signInRef.current?.focus()
  }

  return (
    <div className="login-page">
      <video className="login-video" src={video} autoPlay muted loop playsInline aria-hidden="true" />
      <div className="login-shade" aria-hidden="true" />

      <div className="login-brand">
        <Logo height={84} />
      </div>

      <main className="login-card">
        <div className="eyebrow">HILITE BOULEVARD · BILLING</div>
        <h1>Welcome back</h1>
        <p className="muted">Sign in to continue to your counter.</p>

        <form onSubmit={submit} noValidate>
          <label htmlFor="login">Phone or email</label>
          <input
            id="login"
            ref={loginRef}
            className="field"
            autoComplete="username"
            placeholder="e.g. 98765 43210 or name@hilite.in"
            value={form.login}
            onChange={(e) => setForm({ ...form, login: e.target.value })}
          />

          <label htmlFor="password">Password</label>
          <div className="pw-wrap">
            <input
              id="password"
              className="field"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <button type="button" className="pw-eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? (
                <svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A9.8 9.8 0 0112 5c5 0 9 4.5 10 7-.4 1-1.2 2.3-2.4 3.5M6.6 6.6C4.4 8 2.8 10.1 2 12c1 2.5 5 7 10 7 1.8 0 3.4-.6 4.8-1.4" /></svg>
              ) : (
                <svg viewBox="0 0 24 24"><path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
              )}
            </button>
          </div>

          {error && <div className="form-error" role="alert">{error}</div>}

          <button ref={signInRef} className="btn-signin" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>

        <button type="button" className="link-btn" onClick={() => setHelp(!help)}>
          First time or forgot your password?
        </button>
        {help && (
          <p className="help-note">
            Ask the HiLITE Boulevard admin to create your account or reset your password from <b>Users</b>.
          </p>
        )}

        {demos.length > 0 && (
          <div className="demo">
            <div className="eyebrow small">DEVELOPMENT · DEMO LOGINS</div>
            <div className="chips">
              {demos.map((d) => (
                <button key={d.label} type="button" className="chip" disabled={busy} onClick={() => fillDemo(d)}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
