import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { login, sendPasswordReset } from '../lib/auth'

export default function Login() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function submit(event) {
    event.preventDefault()
    setBusy(true); setError('')
    const result = await login(email.trim(), password)
    setBusy(false)
    if (result.success) navigate('/performance', { replace: true })
    else setError(result.error === 'invalid_credentials' ? 'Email or password is incorrect.' : 'Sign-in is unavailable. Check your account and try again.')
  }

  async function requestReset() {
    const address = email.trim()
    if (!address) { setError('Enter your email address first.'); return }
    setBusy(true); setError(''); setNotice('')
    const result = await sendPasswordReset(address)
    setBusy(false)
    if (result.success) setNotice('If an account exists for that email, a password setup link is on its way.')
    else if (result.error === 'rate_limited') setError('Supabase has temporarily limited email sending. Try again later, or configure custom SMTP in Supabase.')
    else if (result.error === 'email_not_authorized') setError('Supabase’s default email service only sends to project team addresses. Configure custom SMTP to send to other addresses.')
    else setError('Could not send the reset email. Check Supabase Auth email and redirect settings.')
  }

  return <main className="login-screen"><form className="login-card" onSubmit={submit}>
    <span className="eyebrow">MAGANEU · STAFF ACCESS</span><h1>Welcome back</h1><p>Sign in with an invited staff account.</p>
    <label>Email<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>
    <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
    {error && <div className="login-error" role="alert">{error}</div>}
    {notice && <div className="login-notice" role="status">{notice}</div>}
    <button className="clinic-button" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    <button className="login-reset-link" type="button" onClick={requestReset} disabled={busy}>Set or reset your password</button>
    <Link className="login-back-link" to="/register">Register with an admin invitation</Link>
    <Link className="login-back-link" to="/">Return to the dashboard</Link>
  </form></main>
}
