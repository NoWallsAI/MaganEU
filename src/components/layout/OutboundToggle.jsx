import { useEffect, useState, useCallback } from 'react'
import { PhoneOutgoing, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { t, TABLE_PREFIX } from '../../lib/tableName'
import { useAuth } from '../../context/AuthContext'

// Global outbound ON/OFF master switch.
// State lives in a single-row table (t('outbound_state')) and is kept in sync
// across every client via Supabase Realtime — multiple users / machines always
// see the same value.
//
// OWN (élesben): ha be van állítva a VITE_N8N_OUTBOUND_TOGGLE_URL env, a kapcsoló
//   ezen felül logol (t('outbound_toggle_log')) és meghívja az n8n webhookot,
//   ami az Outbound Trigger workflow-t aktiválja/deaktiválja + emailt küld.
// FITCALL (demo): nincs env beállítva → csak a state frissül (realtime sync).
const TOGGLE_WEBHOOK = import.meta.env.VITE_N8N_OUTBOUND_TOGGLE_URL
const TENANT = (TABLE_PREFIX || '').replace(/_$/, '') || 'own'

export default function OutboundToggle() {
  const { user } = useAuth()
  const [enabled, setEnabled] = useState(null) // null = loading
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data } = await supabase
      .from(t('outbound_state'))
      .select('enabled')
      .eq('id', 1)
      .single()
    setEnabled(data?.enabled ?? false)
  }, [])

  useEffect(() => {
    load()
    const channel = supabase
      .channel('outbound-state-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: t('outbound_state') }, (payload) => {
        if (payload.new && typeof payload.new.enabled === 'boolean') setEnabled(payload.new.enabled)
      })
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [load])

  async function toggle() {
    if (busy || enabled === null) return
    const next = !enabled
    setBusy(true)
    setEnabled(next) // optimistic; realtime confirms / corrects

    // A bejelentkezett user emailje már memóriában van (AuthContext) — NE hívjunk
    // supabase.auth.getUser()-t, mert az /auth/v1/user hálózati hívás token-refresh
    // versenyt okozhat és kidobhatja a usert.
    const email = user?.email || null

    const { error } = await supabase
      .from(t('outbound_state'))
      .update({ enabled: next, updated_by_email: email, updated_at: new Date().toISOString() })
      .eq('id', 1)

    if (error) {
      setEnabled(!next) // revert
      setBusy(false)
      toast.error('Failed to update outbound state')
      return
    }

    // OWN only — audit log + n8n webhook (workflow activate/deactivate + email).
    if (TOGGLE_WEBHOOK) {
      supabase.from(t('outbound_toggle_log')).insert({ enabled: next, changed_by_email: email })
      try {
        await fetch(TOGGLE_WEBHOOK, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: next ? 'Activate' : 'Deactivate',
            enabled: next,
            tenant: TENANT,
            email,
            changed_at: new Date().toISOString(),
          }),
        })
      } catch (_) {
        // webhook best-effort — a state már mentve van
      }
    }

    setBusy(false)
    toast.success(next ? 'Outbound calling ENABLED' : 'Outbound calling DISABLED')
  }

  const loading = enabled === null
  const on = enabled === true

  return (
    <button
      onClick={toggle}
      disabled={loading || busy}
      title={on ? 'Outbound calling is ON — click to turn OFF' : 'Outbound calling is OFF — click to turn ON'}
      style={{
        width: '100%',
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '10px 12px',
        borderRadius: 12,
        border: `1px solid ${on ? 'var(--green-border)' : 'var(--border-default)'}`,
        background: on ? 'var(--green-soft)' : 'var(--bg-elevated)',
        color: on ? 'var(--green)' : 'var(--text-secondary)',
        fontSize: 12.5, fontWeight: 600,
        cursor: loading || busy ? 'default' : 'pointer',
        opacity: loading ? 0.6 : 1,
        transition: 'all 0.15s',
      }}
    >
      {busy
        ? <Loader2 size={15} strokeWidth={1.9} className="animate-spin" style={{ flexShrink: 0 }} />
        : <PhoneOutgoing size={15} strokeWidth={1.9} style={{ flexShrink: 0 }} />}

      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.2, flex: 1, minWidth: 0 }}>
        <span style={{ fontSize: 12.5, fontWeight: 700 }}>Outbound Calls</span>
        <span style={{ fontSize: 10.5, fontWeight: 600, opacity: 0.8, letterSpacing: '0.04em' }}>
          {loading ? 'Loading…' : on ? 'ENABLED' : 'DISABLED'}
        </span>
      </span>

      {/* Switch track */}
      <span style={{
        flexShrink: 0,
        width: 38, height: 22, borderRadius: 999,
        background: on ? 'var(--green)' : 'var(--border-strong, var(--border-default))',
        position: 'relative', transition: 'background 0.15s',
        opacity: loading ? 0.5 : 1,
      }}>
        <span style={{
          position: 'absolute', top: 2, left: on ? 18 : 2,
          width: 18, height: 18, borderRadius: '50%',
          background: '#fff', transition: 'left 0.15s',
          boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
        }} />
      </span>
    </button>
  )
}
