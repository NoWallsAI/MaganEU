import { useEffect, useState, useCallback, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Search, Building2, CalendarClock, CheckCircle2, RotateCcw, Archive } from 'lucide-react'
import LinkedinIcon from '../components/icons/LinkedinIcon'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'
import { t } from '../lib/tableName'
import { Input } from '../components/ui/input'
import { Badge } from '../components/ui/badge'
import TierBadge from '../components/ui/TierBadge'
import PriorityBadge from '../components/ui/PriorityBadge'
import TranscriptDrawer from '../components/queue/TranscriptDrawer'

// ⚠ Csak grantelt oszlopok (Phase 1 RLS column-level grants) — azonos a Queue-val.
const CONV_COLS = 'id,lead_id,name,phone,platform_call_id,tier,classification_pending,transcript,conversation_summary,follow_up_priority,follow_up_status,notes,meeting_datetime,lead_company,lead_email,lead_linkedin_url,lead_job_title,lead_website,lead_industry,current_outbound_setup,last_contacted_at,created_at,sentiment,intent_level,objections,classified_at,archived_at'

const STATUS_LABELS = { waiting_callback: 'Waiting Callback', done: 'Done' }

// ── Auto-besorolás tier + priority alapján (3 stage-oszlop) ───────────────────
//   Hot     = high_intent + high priority
//   Warm    = high_intent (egyéb prio)  VAGY  active_interest + high priority
//   Nurture = active_interest (egyéb prio)
function categoryOf(row) {
  const hi = row.tier === 'high_intent'
  const ai = row.tier === 'active_interest'
  const highPrio = row.follow_up_priority === 'high'
  if (hi && highPrio) return 'hot'
  if ((hi && !highPrio) || (ai && highPrio)) return 'warm'
  return 'nurture'
}

const COLUMNS = [
  { key: 'hot',     emoji: '🔥', label: 'Hot',     desc: 'High-intent · top priority', accent: 'var(--red)',   soft: 'var(--red-soft)',   border: 'var(--red-border)'   },
  { key: 'warm',    emoji: '🌤️', label: 'Warm',    desc: 'Strong signal · nurture fast', accent: 'var(--amber)', soft: 'var(--amber-soft)', border: 'var(--amber-border)' },
  { key: 'nurture', emoji: '🌱', label: 'Nurture', desc: 'Active interest · keep warm', accent: 'var(--blue)',  soft: 'var(--blue-soft)',  border: 'var(--blue-border)'  },
]

function useRealtimeConversions(onNewHighIntent) {
  const [rows, setRows] = useState([])

  const fetchAll = useCallback(async () => {
    const { data } = await supabase
      .from(t('conversions'))
      .select(CONV_COLS)
      .eq('classification_pending', false)
      .in('tier', ['high_intent', 'active_interest'])
      .is('archived_at', null)
      .order('created_at', { ascending: false })
    setRows(data || [])
  }, [])

  useEffect(() => {
    fetchAll()
    const channel = supabase
      .channel('crm-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: t('conversions') }, (payload) => {
        const row = payload.new
        if (!row) return
        if (row.archived_at) {
          setRows(prev => prev.filter(r => r.id !== row.id))
          return
        }
        if (row.classification_pending === false && ['high_intent', 'active_interest'].includes(row.tier)) {
          setRows(prev => {
            const exists = prev.find(r => r.id === row.id)
            if (exists) return prev.map(r => r.id === row.id ? row : r)
            if (row.tier === 'high_intent' && onNewHighIntent) onNewHighIntent(row)
            return [row, ...prev]
          })
        }
      })
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [fetchAll, onNewHighIntent])

  const updateRow = useCallback(async (id, patch) => {
    const { data } = await supabase
      .from(t('conversions'))
      .update(patch)
      .eq('id', id)
      .select(CONV_COLS)
      .single()
    if (data) {
      setRows(prev => {
        if (data.archived_at) return prev.filter(r => r.id !== id)
        return prev.map(r => r.id === id ? data : r)
      })
    }
  }, [])

  return { rows, updateRow }
}

function clamp(text, n) {
  if (!text) return ''
  const s = String(text).trim()
  return s.length > n ? s.slice(0, n).trimEnd() + '…' : s
}

function Card({ row, view, accent, onOpen, onMarkDone, onReactivate, onArchive }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      onClick={() => onOpen(row)}
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-default)',
        borderLeft: `3px solid ${accent}`,
        borderRadius: 14,
        padding: '14px 16px',
        cursor: 'pointer',
        display: 'flex', flexDirection: 'column', gap: 10,
        transition: 'border-color 0.15s, box-shadow 0.15s',
      }}
      className="hover:shadow-md"
      onMouseEnter={e => { e.currentTarget.style.borderColor = accent }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-default)'; e.currentTarget.style.borderLeftColor = accent }}
    >
      {/* Badges row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <TierBadge tier={row.tier} />
        {row.follow_up_priority && <PriorityBadge priority={row.follow_up_priority} />}
        <Badge variant={row.follow_up_status === 'done' ? 'done' : 'waiting_callback'} style={{ marginLeft: 'auto' }}>
          {STATUS_LABELS[row.follow_up_status] || row.follow_up_status || '—'}
        </Badge>
      </div>

      {/* Name */}
      <div>
        <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
          {row.name || <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Unknown</span>}
        </p>
        {(row.lead_company || row.lead_job_title) && (
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Building2 size={12} strokeWidth={2} style={{ flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {[row.lead_company, row.lead_job_title].filter(Boolean).join(' · ')}
            </span>
          </p>
        )}
      </div>

      {/* Meeting chip */}
      {row.meeting_datetime && (
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
          padding: '5px 10px', borderRadius: 9,
          background: 'var(--blue-soft)', border: '1px solid var(--blue-border)',
          color: 'var(--blue)', fontSize: 12, fontWeight: 600, fontVariantNumeric: 'tabular-nums',
        }}>
          <CalendarClock size={12} strokeWidth={2} />
          {row.meeting_datetime}
        </div>
      )}

      {/* Summary snippet */}
      {row.conversation_summary && (
        <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          {clamp(row.conversation_summary, 160)}
        </p>
      )}

      {/* Footer actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
        {row.lead_linkedin_url ? (
          <a
            href={row.lead_linkedin_url}
            target="_blank"
            rel="noopener noreferrer"
            title={row.lead_linkedin_url}
            onClick={e => e.stopPropagation()}
            style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              width: 30, height: 30, borderRadius: 8,
              background: 'var(--blue-soft)', color: 'var(--blue)',
              border: '1px solid var(--blue-border)', transition: 'all 0.15s', flexShrink: 0,
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--blue)'; e.currentTarget.style.color = '#fff' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'var(--blue-soft)'; e.currentTarget.style.color = 'var(--blue)' }}
          >
            <LinkedinIcon size={14} strokeWidth={2} />
          </a>
        ) : (
          <span style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 30, height: 30, borderRadius: 8,
            background: 'var(--bg-elevated)', color: 'var(--text-muted)',
            border: '1px solid var(--border-default)', opacity: 0.35, flexShrink: 0,
          }}>
            <LinkedinIcon size={14} strokeWidth={2} />
          </span>
        )}

        <button
          onClick={e => { e.stopPropagation(); onArchive(row) }}
          title="Archive"
          style={{
            marginLeft: 'auto',
            display: 'inline-flex', alignItems: 'center', gap: 6,
            padding: '7px 12px', borderRadius: 9,
            background: 'var(--bg-elevated)', border: '1px solid var(--border-default)',
            color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600, cursor: 'pointer',
            transition: 'all 0.15s', whiteSpace: 'nowrap',
          }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--border-strong)'; e.currentTarget.style.color = 'var(--text-primary)' }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-default)'; e.currentTarget.style.color = 'var(--text-secondary)' }}
        >
          <Archive size={13} strokeWidth={2} /> Archive
        </button>
        {view === 'active' ? (
          <button
            onClick={e => { e.stopPropagation(); onMarkDone(row) }}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '7px 12px', borderRadius: 9,
              background: 'var(--green-soft)', border: '1px solid var(--green-border)',
              color: 'var(--green)', fontSize: 12, fontWeight: 600, cursor: 'pointer',
              transition: 'all 0.15s', whiteSpace: 'nowrap',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--green)'; e.currentTarget.style.color = '#fff' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'var(--green-soft)'; e.currentTarget.style.color = 'var(--green)' }}
          >
            <CheckCircle2 size={13} strokeWidth={2} /> Done
          </button>
        ) : (
          <button
            onClick={e => { e.stopPropagation(); onReactivate(row) }}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '7px 12px', borderRadius: 9,
              background: 'var(--bg-elevated)', border: '1px solid var(--border-default)',
              color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600, cursor: 'pointer',
              transition: 'all 0.15s', whiteSpace: 'nowrap',
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--border-strong)'; e.currentTarget.style.color = 'var(--text-primary)' }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-default)'; e.currentTarget.style.color = 'var(--text-secondary)' }}
          >
            <RotateCcw size={13} strokeWidth={2} /> Reactivate
          </button>
        )}
      </div>
    </motion.div>
  )
}

export default function CrmBoard() {
  const [activeDrawer, setActiveDrawer] = useState(null)
  const [view, setView]   = useState('active') // 'active' | 'inactive'
  const [search, setSearch] = useState('')

  const handleHighIntent = useCallback((row) => {
    toast.success('New High-Intent Opportunity', { description: row.name, duration: 6000 })
  }, [])

  const { rows, updateRow } = useRealtimeConversions(handleHighIntent)

  const markDone   = useCallback((row) => { updateRow(row.id, { follow_up_status: 'done' }); toast.success('Moved to Inactive') }, [updateRow])
  const reactivate = useCallback((row) => { updateRow(row.id, { follow_up_status: 'waiting_callback' }); toast.success('Reactivated') }, [updateRow])
  const archiveRow = useCallback((row) => { updateRow(row.id, { archived_at: new Date().toISOString() }); toast.success('Moved to Archive') }, [updateRow])

  // View filter (active = not done, inactive = done) + search.
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter(r => {
      const isDone = r.follow_up_status === 'done'
      if (view === 'active' && isDone) return false
      if (view === 'inactive' && !isDone) return false
      if (!q) return true
      return [r.name, r.phone, r.lead_company].some(v => v?.toLowerCase().includes(q))
    })
  }, [rows, view, search])

  // Group into the 3 columns (already sorted newest-first from the query).
  const grouped = useMemo(() => {
    const g = { hot: [], warm: [], nurture: [] }
    visible.forEach(r => { g[categoryOf(r)].push(r) })
    return g
  }, [visible])

  const activeCount   = useMemo(() => rows.filter(r => r.follow_up_status !== 'done').length, [rows])
  const inactiveCount = useMemo(() => rows.filter(r => r.follow_up_status === 'done').length, [rows])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>

      {/* ── Page header ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 30, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em', lineHeight: 1.1 }}>
            CRM Board
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 8 }}>
            {visible.length} opportunit{visible.length === 1 ? 'y' : 'ies'} · auto-sorted by tier &amp; priority
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          {/* Search */}
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
            <Input
              type="text"
              placeholder="Search name, company…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ paddingLeft: 42, width: 260 }}
            />
          </div>

          {/* Active / Inactive segmented control */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 4,
            padding: 5, background: 'var(--bg-elevated)',
            border: '1px solid var(--border-default)', borderRadius: 14,
          }}>
            {[
              { v: 'active',   label: 'Active',   count: activeCount },
              { v: 'inactive', label: 'Inactive', count: inactiveCount },
            ].map(tab => (
              <button
                key={tab.v}
                onClick={() => setView(tab.v)}
                style={{
                  padding: '8px 18px', borderRadius: 10,
                  fontSize: 13, fontWeight: 600, cursor: 'pointer',
                  border: 'none', transition: 'all 0.15s', whiteSpace: 'nowrap',
                  background: view === tab.v ? 'var(--blue)' : 'transparent',
                  color: view === tab.v ? '#fff' : 'var(--text-muted)',
                  boxShadow: view === tab.v ? '0 2px 8px var(--blue-glow)' : 'none',
                }}
              >
                {tab.label} <span style={{ opacity: 0.75 }}>· {tab.count}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Board (horizontal scroll) ── */}
      <div style={{
        display: 'flex', gap: 18, overflowX: 'auto', overflowY: 'hidden',
        paddingBottom: 8, height: 'calc(100vh - 280px)', minHeight: 420,
      }}>
        {COLUMNS.map(col => {
          const cards = grouped[col.key]
          return (
            <div
              key={col.key}
              style={{
                flex: '1 1 0', minWidth: 320, maxWidth: 460,
                display: 'flex', flexDirection: 'column', minHeight: 0,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 18,
              }}
            >
              {/* Column header */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '16px 18px',
                borderBottom: '1px solid var(--border-subtle)',
              }}>
                <span style={{ fontSize: 18, lineHeight: 1 }}>{col.emoji}</span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{col.label}</p>
                  <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{col.desc}</p>
                </div>
                <span style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  minWidth: 26, height: 24, padding: '0 8px', borderRadius: 8,
                  background: col.soft, border: `1px solid ${col.border}`,
                  color: col.accent, fontSize: 12, fontWeight: 700,
                }}>
                  {cards.length}
                </span>
              </div>

              {/* Cards list (independent vertical scroll) */}
              <div style={{
                flex: 1, overflowY: 'auto', minHeight: 0,
                padding: '14px', display: 'flex', flexDirection: 'column', gap: 12,
              }}>
                {cards.length === 0 ? (
                  <div style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    minHeight: 120, fontSize: 13, color: 'var(--text-muted)', textAlign: 'center',
                  }}>
                    No opportunities
                  </div>
                ) : (
                  cards.map(row => (
                    <Card
                      key={row.id}
                      row={row}
                      view={view}
                      accent={col.accent}
                      onOpen={setActiveDrawer}
                      onMarkDone={markDone}
                      onReactivate={reactivate}
                      onArchive={archiveRow}
                    />
                  ))
                )}
              </div>
            </div>
          )
        })}
      </div>

      <TranscriptDrawer conv={activeDrawer} onClose={() => setActiveDrawer(null)} />
    </div>
  )
}
