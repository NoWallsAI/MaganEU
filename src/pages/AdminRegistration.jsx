import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'

export function AdminInvites() {
  const { adminAccess } = useAuth()
  const [email, setEmail] = useState('')
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function issue(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setLink('')
    setError('')
    try {
      const { data, error: issueError } = await supabase.rpc('issue_admin_registration_invite', { recipient: email.trim() })
      if (issueError) {
        setError(issueError.code === '22023' ? issueError.message : 'Could not create an invitation. Check your admin access and try again.')
        return
      }
      const url = new URL('/register', window.location.origin)
      url.hash = new URLSearchParams({ invite: data }).toString()
      setLink(url.href)
    } catch {
      setError('Could not reach the registration service. Try again.')
    } finally {
      setBusy(false)
    }
  }

  if (!adminAccess) return <p role="status">Checking admin access…</p>
  if (adminAccess.error) return <p role="alert">Could not verify access. Refresh the page to retry.</p>
  if (!adminAccess.allowed) return <p role="alert">An active administrator account is required.</p>
  return <form className="login-card" onSubmit={issue}>
    <h1>Invite an admin</h1>
    <p>Send the link privately to the email address you enter. It grants administrator access and expires in 24 hours.</p>
    <label>Recipient email<input type="email" required maxLength={254} value={email} onChange={event => { setEmail(event.target.value); setLink(''); setError('') }} disabled={busy} /></label>
    <button className="clinic-button" disabled={busy}>{busy ? 'Creating…' : 'Create invitation'}</button>
    {error && <p className="login-error" role="alert">{error}</p>}
    {link && <label>Invitation link for {email.trim()}<input aria-label="Invitation link" readOnly value={link} onFocus={event => event.target.select()} /><small>Copy this link and send it to the recipient. Creating another link for this email replaces this one.</small></label>}
  </form>
}

export function AdminRegistration() {
  const [invitation, setInvitation] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('invite') || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  async function register(event) {
    event.preventDefault()
    if (busy) return
    setError('')
    const fields = new FormData(event.currentTarget)
    const password = fields.get('password')
    if (password !== fields.get('confirmation')) { setError('Your passwords do not match.'); return }
    if (new TextEncoder().encode(password).length > 72) { setError('Use a shorter password (at most 72 bytes).'); return }
    const value = invitation.trim()
    const token = value.includes('#') ? new URLSearchParams(value.split('#')[1]).get('invite') : value
    if (!/^[a-f0-9]{64}$/.test(token || '')) { setError('Enter the invitation link provided by your administrator.'); return }
    setBusy(true)
    try {
      const { error: registrationError } = await supabase.functions.invoke('register-invited-admin', {
        body: { token, name: fields.get('name').trim(), email: fields.get('email').trim(), password },
      })
      if (registrationError) {
        const response = await registrationError.context?.json?.().catch(() => null)
        setError(response?.message || 'Could not reach the registration service. Try again.')
        return
      }
      window.history.replaceState(window.history.state, '', window.location.pathname)
      setInvitation('')
      setDone(true)
    } catch {
      setError('Could not complete registration. Try signing in or request a new invitation.')
    } finally {
      setBusy(false)
    }
  }

  if (done) return <main className="login-screen"><section className="login-card">
    <h1>Admin account created</h1><p>You can now sign in with your email and password.</p>
    <Link className="clinic-button" to="/login">Sign in</Link>
  </section></main>
  return <main className="login-screen"><form className="login-card" onSubmit={register}>
    <span className="eyebrow">MAGANEU · STAFF ACCESS</span><h1>Create an admin account</h1>
    <p>Use the email address your administrator invited.</p>
    <label>Invitation link or code<input required type="password" autoComplete="off" value={invitation} onChange={e => setInvitation(e.target.value)} /></label>
    <label>Your name<input name="name" autoComplete="name" required maxLength={100} /></label>
    <label>Invited email<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
    <label>Password (at least 12 characters)<input name="password" type="password" autoComplete="new-password" required minLength={12} /></label>
    <label>Confirm password<input name="confirmation" type="password" autoComplete="new-password" required minLength={12} /></label>
    {error && <p className="login-error" role="alert">{error}</p>}
    <button className="clinic-button" disabled={busy}>{busy ? 'Creating account…' : 'Create admin account'}</button>
    <Link className="login-back-link" to="/login">Back to sign in</Link>
  </form></main>
}
