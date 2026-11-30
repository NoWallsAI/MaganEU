import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { t } from '../lib/tableName'
import { useAuth } from '../context/AuthContext'

export function useIsReportAdmin() {
  const { user } = useAuth()
  const [isAdmin, setIsAdmin] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let alive = true
    if (!user) {
      setIsAdmin(false)
      setReady(true)
      return undefined
    }
    setReady(false)
    supabase.rpc(t('is_client_report_admin')).then(({ data, error }) => {
      if (!alive) return
      setIsAdmin(!error && data === true)
      setReady(true)
    })
    return () => { alive = false }
  }, [user])

  return { isAdmin, ready }
}
