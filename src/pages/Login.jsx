import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { login } from '../lib/auth'

export default function Login() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setBusy(true); setError('')
    const result = await login(email.trim(), password)
    setBusy(false)
    if (result.success) navigate('/performance', { replace: true })
    else setError(result.error === 'invalid_credentials' ? 'Email or password is incorrect.' : 'Sign-in is unavailable. Check your account and try again.')
  }

  return <main className="login-screen"><form className="login-card" onSubmit={submit}>
    <span className="eyebrow">MAGANEU · STAFF ACCESS</span><h1>Welcome back</h1><p>Sign in with an invited staff account.</p>
    <label>Email<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>
    <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
    {error && <div className="login-error" role="alert">{error}</div>}
    <button className="clinic-button" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
  </form></main>
}
