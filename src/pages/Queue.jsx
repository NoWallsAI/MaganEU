import { useEffect, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Search, ChevronDown, ChevronLeft, ChevronRight, Eye, CalendarClock, Download, Archive } from 'lucide-react'
import LinkedinIcon from '../components/icons/LinkedinIcon'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import { supabase } from '../lib/supabase'
import { t } from '../lib/tableName'
import { cn } from '../lib/utils'
import { Input } from '../components/ui/input'
import { Button } from '../components/ui/button'
import Checkbox from '../components/ui/Checkbox'
import TierBadge from '../components/ui/TierBadge'
import PriorityBadge from '../components/ui/PriorityBadge'
import Tooltip from '../components/ui/Tooltip'
import TranscriptDrawer from '../components/queue/TranscriptDrawer'

const STATUS_OPTIONS = ['waiting_callback', 'done']
const STATUS_LABELS  = { waiting_callback: 'Waiting Callback', done: 'Done' }
const PAGE_SIZE_OPTIONS = [100, 250, 500]

const TIER_TABS = [
  { value: 'all',              label: 'All' },
  { value: 'high_intent',      label: 'High-Intent' },
  { value: 'active_interest',  label: 'Active-Interest' },
]

// ⚠ Csak grantelt oszlopok (Phase 1 RLS column-level grants).
//   Ha új oszlop kell, először adj GRANT SELECT-et az authenticated role-nak.
const CONV_COLS = 'id,lead_id,name,phone,platform_call_id,tier,classification_pending,transcript,conversation_summary,follow_up_priority,follow_up_status,notes,meeting_datetime,lead_company,lead_email,lead_linkedin_url,lead_job_title,lead_website,lead_industry,current_outbound_setup,last_contacted_at,created_at,sentiment,intent_level,objections,classified_at,archived_at'

// Convert YYYY-MM-DD HH:MM stored string ↔ datetime-local input value (YYYY-MM-DDTHH:MM)
function toInputValue(stored) {
  if (!stored) return ''
  return stored.replace(' ', 'T').slice(0, 16)
}
function fromInputValue(inputVal) {
  if (!inputVal) return null
  return inputVal.replace('T', ' ').slice(0, 16)
}

function useRealtimeQueue(onNewHighIntent) {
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
      .channel('queue-realtime')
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

export default function Queue() {
  const [activeDrawer,   setActiveDrawer]   = useState(null)
  const [search,         setSearch]         = useState('')
  const [tierFilter,     setTierFilter]     = useState('all')
  const [editingNotes,   setEditingNotes]   = useState({})
  const [editingMeeting, setEditingMeeting] = useState({})
  const [page,           setPage]           = useState(1)
  const [pageSize,       setPageSize]       = useState(100)
  const [selectedIds,    setSelectedIds]    = useState(() => new Set())
  const [view,           setView]           = useState('active')

  const handleHighIntent = useCallback((row) => {
    toast.success('New High-Intent Opportunity', {
      description: row.name,
      duration: 6000,
    })
  }, [])

  const { rows, updateRow } = useRealtimeQueue(handleHighIntent)

  async function handleStatusChange(id, status) {
    await updateRow(id, { follow_up_status: status })
  }

  async function handleArchive(row) {
    await updateRow(row.id, { archived_at: new Date().toISOString() })
    toast.success('Moved to Archive')
  }

  async function handleNotesSave(id) {
    const notes = editingNotes[id]
    if (notes === undefined) return
    await updateRow(id, { notes })
    setEditingNotes(prev => { const n = {...prev}; delete n[id]; return n })
  }

  async function handleMeetingSave(id) {
    const raw = editingMeeting[id]
    if (raw === undefined) return
    await updateRow(id, { meeting_datetime: fromInputValue(raw) })
    setEditingMeeting(prev => { const n = {...prev}; delete n[id]; return n })
  }

  const filtered = rows.filter(r => {
    const q = search.toLowerCase()
    const matchSearch = !q || [r.name, r.phone].some(v => v?.toLowerCase().includes(q))
    const matchTier = tierFilter === 'all' || r.tier === tierFilter
    return matchSearch && matchTier
  })

  const activeCount   = filtered.filter(r => r.follow_up_status !== 'done').length
  const inactiveCount = filtered.filter(r => r.follow_up_status === 'done').length
  const visible = filtered.filter(r => view === 'active' ? r.follow_up_status !== 'done' : r.follow_up_status === 'done')

  const totalPages = Math.max(1, Math.ceil(visible.length / pageSize))
  const paged = visible.slice((page - 1) * pageSize, page * pageSize)

  useEffect(() => { setPage(1) }, [search, tierFilter, pageSize, view])

  // Clear bulk selection when the filter set changes (search / tier).
  useEffect(() => { setSelectedIds(new Set()) }, [search, tierFilter])

  // ── Bulk selection (export) — operates across ALL filtered rows, not just page ──
  const allVisibleSelected  = visible.length > 0 && visible.every(r => selectedIds.has(r.id))
  const someVisibleSelected = visible.some(r => selectedIds.has(r.id))

  function toggleOne(id) {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }
  function toggleAllFiltered() {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (allVisibleSelected) visible.forEach(r => next.delete(r.id))
      else visible.forEach(r => next.add(r.id))
      return next
    })
  }

  const prettify = s => (s ? String(s).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : '')

  function toExportRow(r, extra = {}) {
    return {
      Name: r.name || '',
      Phone: r.phone || '',
      Company: r.lead_company || '',
      Title: r.lead_job_title || '',
      Email: r.lead_email || '',
      LinkedIn: r.lead_linkedin_url || '',
      Tier: prettify(r.tier),
      Priority: prettify(r.follow_up_priority),
      Status: STATUS_LABELS[r.follow_up_status] || r.follow_up_status || '',
      'Meeting date / time': r.meeting_datetime || '',
      'Outbound setup': r.current_outbound_setup || '',
      Summary: r.conversation_summary || '',
      Notes: r.notes || '',
      ...extra,
    }
  }

  // Export a search+tier set (not the Active/Inactive view). XLSX: two sheets. CSV: Queue State column.
  function exportQueue(bookType) {
    const source = selectedIds.size > 0 ? filtered.filter(r => selectedIds.has(r.id)) : filtered
    if (!source.length) { toast.error('Nothing to export'); return }
    const wb = XLSX.utils.book_new()
    const ext = bookType === 'csv' ? 'csv' : 'xlsx'
    const ts = new Date().toISOString().slice(0, 10)
    if (bookType === 'csv') {
      const data = source.map(r => toExportRow(r, {
        'Queue State': r.follow_up_status === 'done' ? 'Inactive' : 'Active',
      }))
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Follow-Up Queue')
    } else {
      const activeRows   = source.filter(r => r.follow_up_status !== 'done').map(r => toExportRow(r))
      const inactiveRows = source.filter(r => r.follow_up_status === 'done').map(r => toExportRow(r))
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(activeRows), 'Active')
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(inactiveRows), 'Inactive')
    }
    XLSX.writeFile(wb, `follow-up-queue-${ts}.${ext}`, { bookType })
    toast.success(`Exported ${source.length} row${source.length !== 1 ? 's' : ''}`)
  }

  function tabActiveStyle(t) {
    if (tierFilter !== t) return {}
    if (t === 'high_intent')     return { background: 'var(--green)', color: '#fff', boxShadow: '0 2px 8px var(--green-glow)' }
    if (t === 'active_interest') return { background: 'var(--blue)',  color: '#fff', boxShadow: '0 2px 8px var(--blue-glow)' }
    return { background: 'var(--bg-elevated)', color: 'var(--text-primary)' }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>

      {/* ── Page header ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 30, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em', lineHeight: 1.1 }}>
            Sales Follow-Up Queue
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 8 }}>
            {visible.length} interested opportunit{visible.length === 1 ? 'y' : 'ies'}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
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
          <Button
            variant="outline"
            onClick={() => exportQueue('csv')}
            disabled={filtered.length === 0}
            title={selectedIds.size > 0 ? `Export ${selectedIds.size} selected` : 'Export search + tier set'}
            style={{ height: 44, padding: '0 18px', fontSize: 13, gap: 8, whiteSpace: 'nowrap' }}
          >
            <Download size={14} /> Export CSV
          </Button>
          <Button
            variant="outline"
            onClick={() => exportQueue('xlsx')}
            disabled={filtered.length === 0}
            title={selectedIds.size > 0 ? `Export ${selectedIds.size} selected` : 'Export all rows'}
            style={{ height: 44, padding: '0 18px', fontSize: 13, gap: 8, whiteSpace: 'nowrap' }}
          >
            <Download size={14} /> Export Excel
          </Button>
        </div>
      </div>

      {/* ── Filters ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        {/* Search */}
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <Input
            type="text"
            placeholder="Search name, phone…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: 42, width: 300 }}
          />
        </div>

        {/* Tier tabs */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 4,
          padding: 5,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-default)',
          borderRadius: 14,
        }}>
          {TIER_TABS.map(tab => (
            <button
              key={tab.value}
              onClick={() => setTierFilter(tab.value)}
              style={{
                padding: '8px 18px',
                borderRadius: 10,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                border: 'none',
                transition: 'all 0.15s',
                whiteSpace: 'nowrap',
                background: tierFilter === tab.value ? undefined : 'transparent',
                color: tierFilter === tab.value ? undefined : 'var(--text-muted)',
                ...tabActiveStyle(tab.value),
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Page size selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 500 }}>Rows per page</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {PAGE_SIZE_OPTIONS.map(n => (
              <button
                key={n}
                onClick={() => setPageSize(n)}
                style={{
                  padding: '7px 14px', borderRadius: 8,
                  fontSize: 12, fontWeight: 600,
                  cursor: 'pointer', transition: 'all 0.15s',
                  border: pageSize === n ? 'none' : '1px solid var(--border-default)',
                  background: pageSize === n ? 'var(--blue)' : 'transparent',
                  color: pageSize === n ? '#fff' : 'var(--text-muted)',
                }}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Bulk selection bar ── */}
      {selectedIds.size > 0 && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 14,
          padding: '12px 18px',
          background: 'var(--blue-soft)',
          border: '1px solid var(--blue-border)',
          borderRadius: 14,
        }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
            {selectedIds.size} selected
          </span>
          <Button size="sm" onClick={() => exportQueue('csv')} style={{ height: 36, padding: '0 14px', gap: 8 }}>
            <Download size={14} /> Export CSV
          </Button>
          <Button size="sm" onClick={() => exportQueue('xlsx')} style={{ height: 36, padding: '0 14px', gap: 8 }}>
            <Download size={14} /> Export Excel
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())} style={{ height: 36, padding: '0 12px' }}>
            Clear
          </Button>
        </div>
      )}

      {/* ── Table ── */}
      <div className="premium-table-container">
        {paged.length === 0 ? (
          <div style={{ padding: '80px 0', textAlign: 'center', fontSize: 14, color: 'var(--text-muted)' }}>
            No opportunities found
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border-default)' }}>
                  <th style={{
                    padding: '16px 20px', width: 44, textAlign: 'left',
                    position: 'sticky', top: 0, zIndex: 10, background: 'var(--bg-elevated)',
                  }}>
                    <Checkbox
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      onChange={toggleAllFiltered}
                      ariaLabel="Select all opportunities"
                    />
                  </th>
                  {['Name', 'Phone', 'Company', 'Title', 'LinkedIn', 'Tier', 'Priority', 'Status', 'Meeting date / time', 'Outbound setup', 'Summary', 'Notes', ''].map(h => (
                    <th key={h} style={{
                      padding: '16px 20px',
                      textAlign: 'left',
                      fontSize: 12,
                      fontWeight: 700,
                      color: 'var(--text-secondary)',
                      whiteSpace: 'nowrap',
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                      position: 'sticky', top: 0, zIndex: 10,
                      background: 'var(--bg-elevated)',
                    }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paged.map((row, i) => (
                  <motion.tr
                    key={row.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.015 }}
                    onClick={() => setActiveDrawer(row)}
                    style={{ borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer' }}
                    className="hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    <td style={{ padding: '20px 20px', width: 44 }} onClick={e => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedIds.has(row.id)}
                        onChange={() => toggleOne(row.id)}
                        ariaLabel={`Select ${row.name}`}
                      />
                    </td>
                    <td style={{ padding: '20px 20px', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                      {row.name}
                    </td>
                    <td style={{ padding: '20px 20px', color: 'var(--text-secondary)', fontWeight: 500, whiteSpace: 'nowrap' }}>
                      {row.phone}
                    </td>

                    {/* Company (migration-002) */}
                    <td style={{ padding: '20px 20px', color: 'var(--text-secondary)', fontWeight: 500, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={row.lead_company || ''}>
                      {row.lead_company || <span style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontWeight: 400 }}>—</span>}
                    </td>

                    {/* Job Title (migration-002) */}
                    <td style={{ padding: '20px 20px', color: 'var(--text-muted)', fontWeight: 500, fontSize: 12.5, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={row.lead_job_title || ''}>
                      {row.lead_job_title || <span style={{ fontStyle: 'italic' }}>—</span>}
                    </td>

                    {/* LinkedIn icon (migration-002) */}
                    <td style={{ padding: '20px 20px', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                      {row.lead_linkedin_url ? (
                        <a
                          href={row.lead_linkedin_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={row.lead_linkedin_url}
                          style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            width: 30, height: 30, borderRadius: 8,
                            background: 'var(--blue-soft)',
                            color: 'var(--blue)',
                            border: '1px solid var(--blue-border)',
                            transition: 'all 0.15s',
                          }}
                          onMouseEnter={e => {
                            e.currentTarget.style.background = 'var(--blue)'
                            e.currentTarget.style.color = '#fff'
                          }}
                          onMouseLeave={e => {
                            e.currentTarget.style.background = 'var(--blue-soft)'
                            e.currentTarget.style.color = 'var(--blue)'
                          }}
                        >
                          <LinkedinIcon size={14} strokeWidth={2} />
                        </a>
                      ) : (
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                          width: 30, height: 30, borderRadius: 8,
                          background: 'var(--bg-elevated)',
                          color: 'var(--text-muted)',
                          border: '1px solid var(--border-default)',
                          opacity: 0.35,
                        }}>
                          <LinkedinIcon size={14} strokeWidth={2} />
                        </span>
                      )}
                    </td>

                    <td style={{ padding: '20px 20px' }}>
                      <TierBadge tier={row.tier} />
                    </td>
                    <td style={{ padding: '20px 20px' }}>
                      {row.follow_up_priority
                        ? <PriorityBadge priority={row.follow_up_priority} />
                        : <span style={{ color: 'var(--text-muted)' }}>—</span>
                      }
                    </td>

                    {/* Status dropdown */}
                    <td style={{ padding: '20px 20px' }} onClick={e => e.stopPropagation()}>
                      <div style={{ position: 'relative', display: 'inline-block' }}>
                        <select
                          value={row.follow_up_status}
                          onChange={e => handleStatusChange(row.id, e.target.value)}
                          style={{
                            appearance: 'none',
                            paddingLeft: 14, paddingRight: 28, paddingTop: 8, paddingBottom: 8,
                            borderRadius: 8,
                            fontSize: 12, fontWeight: 600,
                            background: 'var(--bg-elevated)',
                            border: '1px solid var(--border-default)',
                            color: 'var(--text-primary)',
                            cursor: 'pointer',
                            outline: 'none',
                          }}
                        >
                          {STATUS_OPTIONS.map(s => (
                            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                          ))}
                        </select>
                        <ChevronDown size={11} style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                      </div>
                    </td>

                    {/* Meeting date / time — inline editable, datetime-local picker */}
                    <td style={{ padding: '20px 20px', minWidth: 180 }} onClick={e => e.stopPropagation()}>
                      {editingMeeting[row.id] !== undefined ? (
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <input
                            autoFocus
                            type="datetime-local"
                            value={editingMeeting[row.id]}
                            onChange={e => setEditingMeeting(p => ({...p, [row.id]: e.target.value}))}
                            style={{
                              flex: 1, padding: '7px 10px', borderRadius: 8, fontSize: 12,
                              background: 'var(--bg-input)', border: '1px solid var(--blue-border)',
                              color: 'var(--text-primary)', outline: 'none',
                            }}
                          />
                          <Button size="sm" onClick={() => handleMeetingSave(row.id)} style={{ height: 28, fontSize: 11, padding: '0 10px' }}>Save</Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditingMeeting(p => { const n={...p}; delete n[row.id]; return n })} style={{ height: 28, fontSize: 11, padding: '0 8px' }}>✕</Button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setEditingMeeting(p => ({...p, [row.id]: toInputValue(row.meeting_datetime)}))}
                          style={{
                            display: 'inline-flex', alignItems: 'center', gap: 8,
                            padding: '7px 12px', borderRadius: 10,
                            fontSize: 12, fontWeight: row.meeting_datetime ? 600 : 500,
                            background: row.meeting_datetime ? 'var(--blue-soft)' : 'transparent',
                            border: row.meeting_datetime ? '1px solid var(--blue-border)' : '1px dashed var(--border-default)',
                            color: row.meeting_datetime ? 'var(--blue)' : 'var(--text-muted)',
                            cursor: 'pointer',
                            transition: 'all 0.15s',
                            fontVariantNumeric: 'tabular-nums',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <CalendarClock size={13} strokeWidth={2} />
                          {row.meeting_datetime || <span style={{ fontStyle: 'italic', opacity: 0.7 }}>Set date…</span>}
                        </button>
                      )}
                    </td>

                    {/* Outbound setup (migration-003) — read-only tooltip cell */}
                    <td style={{ padding: '20px 20px', maxWidth: 200 }}>
                      <Tooltip content={row.current_outbound_setup} maxWidth={360}>
                        <p style={{ fontSize: 12, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 180 }}>
                          {row.current_outbound_setup || <span style={{ fontStyle: 'italic', opacity: 0.5 }}>—</span>}
                        </p>
                      </Tooltip>
                    </td>

                    {/* Summary tooltip */}
                    <td style={{ padding: '20px 20px', maxWidth: 160 }}>
                      <Tooltip content={row.conversation_summary} maxWidth={320}>
                        <p style={{ fontSize: 12, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 140 }}>
                          {row.conversation_summary || '—'}
                        </p>
                      </Tooltip>
                    </td>

                    {/* Notes inline editable */}
                    <td style={{ padding: '20px 20px', minWidth: 180 }} onClick={e => e.stopPropagation()}>
                      {editingNotes[row.id] !== undefined ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <textarea
                            autoFocus
                            rows={2}
                            value={editingNotes[row.id]}
                            onChange={e => setEditingNotes(p => ({...p, [row.id]: e.target.value}))}
                            onKeyDown={e => {
                              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleNotesSave(row.id) }
                            }}
                            onBlur={() => handleNotesSave(row.id)}
                            style={{
                              flex: 1, padding: '6px 10px', borderRadius: 8, fontSize: 12,
                              background: 'var(--bg-input)', border: '1px solid var(--blue-border)',
                              color: 'var(--text-primary)', resize: 'none', outline: 'none',
                            }}
                          />
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <Button size="sm" onClick={() => handleNotesSave(row.id)} style={{ height: 28, fontSize: 11, padding: '0 10px' }}>Save</Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditingNotes(p => { const n={...p}; delete n[row.id]; return n })} style={{ height: 28, fontSize: 11, padding: '0 10px' }}>✕</Button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => setEditingNotes(p => ({...p, [row.id]: row.notes || ''}))}
                          style={{
                            fontSize: 12, color: 'var(--text-muted)', textAlign: 'left',
                            background: 'none', border: 'none', cursor: 'pointer', width: '100%',
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                          }}
                        >
                          {row.notes || <span style={{ fontStyle: 'italic', opacity: 0.5 }}>Add note…</span>}
                        </button>
                      )}
                    </td>

                    <td style={{ padding: '20px 20px' }} onClick={e => e.stopPropagation()}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <Button variant="outline" size="sm" onClick={() => setActiveDrawer(row)} style={{ height: 34, padding: '0 16px', gap: 6, fontSize: 12, whiteSpace: 'nowrap', minWidth: 72 }}>
                          <Eye size={13} />
                          View
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => handleArchive(row)} style={{ height: 34, padding: '0 12px', gap: 6, fontSize: 12, whiteSpace: 'nowrap' }}>
                          <Archive size={13} />
                          Archive
                        </Button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ── Pagination ── */}
        {visible.length > 0 && (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '16px 24px',
            borderTop: '1px solid var(--border-subtle)',
          }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Page {page} of {totalPages} · {visible.length} total
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Button variant="outline" size="sm" onClick={() => setPage(p => p - 1)} disabled={page === 1} style={{ height: 34, padding: '0 12px' }}>
                <ChevronLeft size={13} />
              </Button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const p = Math.max(1, Math.min(page - 2, totalPages - 4)) + i
                return (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    style={{
                      height: 34, width: 34, borderRadius: 8,
                      fontSize: 13, fontWeight: 600,
                      cursor: 'pointer', border: 'none', transition: 'all 0.15s',
                      background: page === p ? 'var(--blue)' : 'transparent',
                      color: page === p ? '#fff' : 'var(--text-muted)',
                    }}
                  >
                    {p}
                  </button>
                )
              })}
              <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page === totalPages} style={{ height: 34, padding: '0 12px' }}>
                <ChevronRight size={13} />
              </Button>
            </div>
          </div>
        )}
      </div>

      <TranscriptDrawer conv={activeDrawer} onClose={() => setActiveDrawer(null)} />
    </div>
  )
}
