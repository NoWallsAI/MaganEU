import { isPreviewMode, supabase } from './supabase'

const THEME_KEY = 'ioe_theme'

/* ─── Login via Supabase Auth ─────────────────────────────────
   Auth users élnek a Supabase Auth users táblában.
   A signInWithPassword automatikusan kezeli a localStorage session-t,
   az auto-refresh token-t és az onAuthStateChange eventet (AuthContext figyeli).
   A `remember` paraméter MEGMARAD a UI kompatibilitás miatt, de
   pillanatnyilag nincs effektusa — Mission 2-ben (session persistence)
   kerül implementálásra. */
export async function login(email, password /*, remember */) {
  if (isPreviewMode) return { success: false, error: 'supabase_not_configured' }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })

  if (error || !data?.session) {
    return {
      success: false,
      error: mapAuthError(error),
    }
  }
  return { success: true }
}

export async function sendPasswordReset(email) {
  if (isPreviewMode) return { success: false, error: 'supabase_not_configured' }
  const redirectTo = `${window.location.origin}/reset-password`
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
  return error ? { success: false, error: mapAuthError(error) } : { success: true }
}

export async function updatePassword(password) {
  if (isPreviewMode) return { success: false, error: 'supabase_not_configured' }
  const { error } = await supabase.auth.updateUser({ password })
  return error ? { success: false, error: mapAuthError(error) } : { success: true }
}

export async function logout() {
  if (isPreviewMode) return
  await supabase.auth.signOut()
}

function mapAuthError(error) {
  if (!error) return 'invalid_credentials'
  const msg = (error.message || '').toLowerCase()
  const code = (error.code || '').toLowerCase()
  if (code.includes('rate_limit') || msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'rate_limited'
  }
  if (code.includes('email_not_authorized') || msg.includes('email address not authorized')) {
    return 'email_not_authorized'
  }
  if (msg.includes('invalid login') || msg.includes('invalid credentials')) {
    return 'invalid_credentials'
  }
  if (msg.includes('email')) return 'invalid_email'
  return 'default'
}

/* ─── Theme helpers ───────────────────────────────────────── */
export function getSavedTheme() {
  return localStorage.getItem(THEME_KEY) || 'dark'
}

export function saveTheme(theme) {
  localStorage.setItem(THEME_KEY, theme)
}
