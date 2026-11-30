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
    loading,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
