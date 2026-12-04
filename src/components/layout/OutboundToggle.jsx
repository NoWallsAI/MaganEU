import { useEffect, useState, useCallback } from 'react'
import { PhoneOutgoing, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { t } from '../../lib/tableName'

// The n8n endpoint updates the single-row state in Supabase. Realtime keeps
// every authenticated Dashboard session in sync with that database row.
const TOGGLE_WEBHOOK = import.meta.env.VITE_N8N_OUTBOUND_TOGGLE_URL

export default function OutboundToggle() {
  const [enabled, setEnabled] = useState(null) // null = loading
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data } = await supabase
      .from(t('outbound_state'))
      .select('is_enabled')
      .eq('id', 1)
      .single()
    setEnabled(data?.is_enabled ?? false)
  }, [])

  useEffect(() => {
    load()
    const channel = supabase
      .channel('outbound-state-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: t('outbound_state') }, (payload) => {
        if (payload.new && typeof payload.new.is_enabled === 'boolean') setEnabled(payload.new.is_enabled)
      })
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [load])

  async function toggle() {
    if (busy || enabled === null) return
    if (!TOGGLE_WEBHOOK) {
      toast.error('Outbound toggle endpoint is not configured.')
      return
    }
    const next = !enabled
    setBusy(true)
    setEnabled(next) // optimistic; realtime confirms / corrects

    try {
      const response = await fetch(TOGGLE_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: new URLSearchParams({ enabled: String(next) }),
      })
      const result = await response.json()
      if (!response.ok || result?.ok !== true || typeof result?.is_enabled !== 'boolean') {
        throw new Error('Outbound state update was rejected.')
      }
      setEnabled(result.is_enabled)
      toast.success(result.is_enabled ? 'Outbound calling ENABLED' : 'Outbound calling DISABLED')
    } catch (_) {
      setEnabled(!next)
      toast.error('Failed to update outbound state')
    } finally {
      setBusy(false)
    }
  }

  const loading = enabled === null
  const on = enabled === true

  return (
    <button
      onClick={toggle}
      disabled={loading || busy || !TOGGLE_WEBHOOK}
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
        cursor: loading || busy || !TOGGLE_WEBHOOK ? 'default' : 'pointer',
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
