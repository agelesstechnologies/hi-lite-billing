import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import Logo from '../components/Logo'
import video from '../assets/Ageless_Roller_Coaster_Loop.mp4'

const labelCls = 'mb-2 block text-[0.92rem] font-bold'
const eyeCls = 'size-[19px] fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]'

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
    <div className="relative flex min-h-full items-center justify-end overflow-hidden bg-bg px-[clamp(16px,5vw,92px)] py-12 max-md:justify-center max-md:pt-[120px]">
      <video className="fixed inset-0 z-0 size-full object-cover" src={video} autoPlay muted loop playsInline aria-hidden="true" />
      <div className="fixed inset-0 z-[1] bg-[linear-gradient(90deg,rgb(5_10_20/0)_35%,rgb(5_10_20/0.55)_70%,rgb(5_10_20/0.8)_100%),linear-gradient(180deg,rgb(5_10_20/0.35)_0%,rgb(5_10_20/0)_25%)] max-md:bg-[rgb(5_10_20/0.55)]" aria-hidden="true" />

      <div className="fixed top-10 left-[clamp(20px,3vw,56px)] z-[2] max-md:absolute max-md:top-7 max-md:left-1/2 max-md:-translate-x-1/2">
        <Logo height={84} />
      </div>

      <main className="relative z-[2] w-[min(480px,100%)] rounded-[26px] border border-line-2 bg-[rgb(6_12_26/0.86)] px-10 pt-11 pb-[34px] shadow-[0_30px_80px_rgb(0_0_0/0.55),inset_0_1px_0_rgb(255_255_255/0.04)] backdrop-blur-[14px] before:absolute before:-top-px before:right-7 before:left-7 before:h-[3px] before:rounded-[3px] before:bg-linear-to-r before:from-orange-2 before:via-orange before:via-45% before:to-blue-2 before:content-[''] max-xs:px-[22px] max-xs:pt-[34px] max-xs:pb-[26px]">
        <div className="eyebrow">HILITE BOULEVARD · BILLING</div>
        <h1 className="mt-2.5 mb-1.5 text-[2.05rem] font-black">Welcome back</h1>
        <p className="mt-0 mb-[26px] text-slate-300">Sign in to continue to your counter.</p>

        <form onSubmit={submit} noValidate>
          <label htmlFor="login" className={labelCls}>Phone or email</label>
          <input
            id="login"
            ref={loginRef}
            className="field"
            autoComplete="username"
            placeholder="e.g. 98765 43210 or name@hilite.in"
            value={form.login}
            onChange={(e) => setForm({ ...form, login: e.target.value })}
          />

          <label htmlFor="password" className={`${labelCls} mt-[18px]`}>Password</label>
          <div className="relative">
            <input
              id="password"
              className="field pr-[52px]"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <button type="button" className="absolute top-1/2 right-2 grid size-[38px] -translate-y-1/2 place-items-center rounded-lg border-0 bg-transparent text-slate-300 hover:bg-white/6" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? (
                <svg viewBox="0 0 24 24" className={eyeCls}><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A9.8 9.8 0 0112 5c5 0 9 4.5 10 7-.4 1-1.2 2.3-2.4 3.5M6.6 6.6C4.4 8 2.8 10.1 2 12c1 2.5 5 7 10 7 1.8 0 3.4-.6 4.8-1.4" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" className={eyeCls}><path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
              )}
            </button>
          </div>

          {error && <div className="form-error" role="alert">{error}</div>}

          <button ref={signInRef} className="btn-cta" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>

        <button type="button" className="mx-auto mt-5 block border-0 bg-transparent font-semibold text-blue-2 hover:underline" onClick={() => setHelp(!help)}>
          First time or forgot your password?
        </button>
        {help && (
          <p className="mt-2.5 mb-0 text-center text-[0.88rem] text-slate-300">
            Ask the HiLITE Boulevard admin to create your account or reset your password from <b>Users</b>.
          </p>
        )}

        {demos.length > 0 && (
          <div className="mt-[26px] border-t border-line pt-[22px]">
            <div className="eyebrow text-[0.68rem]">DEVELOPMENT · DEMO LOGINS</div>
            <div className="mt-3.5 flex flex-wrap gap-2">
              {demos.map((d) => (
                <button key={d.label} type="button" className="rounded-lg border border-[#1f2a3c] bg-[#070d19] px-4 py-[9px] font-bold enabled:hover:border-orange" disabled={busy} onClick={() => fillDemo(d)}>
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
