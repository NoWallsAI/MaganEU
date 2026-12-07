import { createContext, useContext, useEffect, useState } from 'react'
import { isPreviewMode, supabase } from '../lib/supabase'

const PREVIEW_SESSION = {
  user: { id: 'local-preview', email: 'preview@local.test', user_metadata: { full_name: 'Local Preview' } },
}

const AuthContext = createContext({
  session: null,
  user: null,
  loading: true,
})

export function AuthProvider({ children }) {
  const [session, setSession] = useState(isPreviewMode ? PREVIEW_SESSION : null)
  const [loading, setLoading] = useState(!isPreviewMode)
  const [adminProfile, setAdminProfile] = useState(null)
  const userId = session?.user?.id

  useEffect(() => {
    if (!userId || isPreviewMode) return
    let active = true
    supabase.from('user_profiles').select('role, is_active').eq('id', userId).maybeSingle()
      .then(({ data, error }) => {
        if (active) setAdminProfile({ userId, allowed: data?.role === 'admin' && data?.is_active, error: Boolean(error) })
      })
    return () => { active = false }
  }, [userId])

  useEffect(() => {
    if (isPreviewMode) return undefined
    let mounted = true

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      setSession(data.session ?? null)
      setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession ?? null)
    })

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const value = {
    session,
    user: session?.user ?? null,
    adminAccess: adminProfile && adminProfile.userId === userId ? adminProfile : null,
    loading,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
