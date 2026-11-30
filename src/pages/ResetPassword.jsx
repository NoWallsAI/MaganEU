import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { updatePassword } from '../lib/auth'
import { useAuth } from '../context/AuthContext'

export default function ResetPassword() {
  const navigate = useNavigate()
  const { session, loading } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (password.length < 8) { setError('Use at least 8 characters for your password.'); return }
    if (password !== confirm) { setError('The passwords do not match.'); return }
    setBusy(true)
    const result = await updatePassword(password)
    setBusy(false)
    if (result.success) navigate('/performance', { replace: true })
    else setError('The link may have expired. Request a new password link from the sign-in page.')
  }

  return <main className="login-screen"><form className="login-card" onSubmit={submit}>
    <span className="eyebrow">MAGANEU · ACCOUNT SETUP</span>
    <h1>Set your password</h1>
    <p>Choose a password for {session?.user?.email || 'your staff account'}.</p>
    {loading ? <p>Checking your secure link…</p> : session ? <>
      <label>New password<input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={event => setPassword(event.target.value)} /></label>
      <label>Confirm password<input type="password" autoComplete="new-password" required minLength={8} value={confirm} onChange={event => setConfirm(event.target.value)} /></label>
      {error && <div className="login-error" role="alert">{error}</div>}
      <button className="clinic-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
    </> : <>
      <div className="login-error" role="alert">This password link is invalid or expired. Request another one from the sign-in page.</div>
      <Link className="login-reset-link" to="/login">Back to sign in</Link>
    </>}
  </form></main>
}
