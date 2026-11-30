import { useEffect, useState, useCallback, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Search, Upload, ChevronDown, ChevronUp, Pencil, Archive, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import LinkedinIcon from '../components/icons/LinkedinIcon'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import { supabase } from '../lib/supabase'
import { t } from '../lib/tableName'
import { cn } from '../lib/utils'
import { Input } from '../components/ui/input'
import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/badge'
import Checkbox from '../components/ui/Checkbox'
import EditLeadModal from '../components/leads/EditLeadModal'
import ImportProgressCard from '../components/leads/ImportProgressCard'
import {
  createImportJob,
  fetchJob,
  getActiveJobId,
  isActiveStatus,
  markJobFailed,
  setActiveJobId,
} from '../lib/importJobs'

const PAGE_SIZE_OPTIONS = [100, 250, 500]

const STATUS_LABELS = {
  pending:         'Pending',
  in_progress:     'In Progress',
  pending_retry:   'Pending Retry',
  do_not_contact:  'Do Not Contact',
  bad_data:        'Bad Data',
  no_answer:       'No Answer',
  not_interested:  'Not Interested',
  converted:       'Converted',
  callback_scheduled: 'Callback Scheduled',
  archived:        'Archived',
}

// Lead schema (migration-002 utáni állapot):
//   - Alap: name, phone, status, created_at
//   - Profile: company, email, linkedin_url, job_title, website, industry
//   Table-ben látszik: Name | Phone | Company | LinkedIn | Status | Added
//   EditLeadModal-ban szerkeszthető: a teljes profile
const COLUMNS = [
  { key: 'name',         label: 'Name',     sortable: true  },
  { key: 'phone',        label: 'Phone',    sortable: false },
  { key: 'company',      label: 'Company',  sortable: true  },
  { key: 'linkedin_url', label: 'LinkedIn', sortable: false },
  { key: 'status',       label: 'Status',   sortable: true  },
  { key: 'created_at',   label: 'Added',    sortable: true  },
]

export default function Leads() {
  const [rows,         setRows]         = useState([])
  const [total,        setTotal]        = useState(0)
  const [loading,      setLoading]      = useState(true)
  const [search,       setSearch]       = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortKey,      setSortKey]      = useState('created_at')
  const [sortDir,      setSortDir]      = useState('desc')
  const [page,         setPage]         = useState(1)
  const [pageSize,     setPageSize]     = useState(100)
  const [editLead,     setEditLead]     = useState(null)
  const [activeJob,    setActiveJob]    = useState(null)
  const [parsingFile,  setParsingFile]  = useState(false)
  const [selectedIds,  setSelectedIds]  = useState(() => new Set())
  const fileRef = useRef(null)

  const importInProgress = !!activeJob && isActiveStatus(activeJob.status)

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  const fetchLeads = useCallback(async () => {
    setLoading(true)
    const from = (page - 1) * pageSize
    const to   = from + pageSize - 1

    // ⚠ Csak grantelt oszlopok (Phase 1 RLS column-level grants + migration-002 profile).
    //   Ha új oszlop kell, először adj GRANT SELECT-et az authenticated role-nak.
    const COLS = 'id,name,phone,source,status,retry_count,last_called_at,platform_call_id,created_at,last_disconnection_reason,archived_at,next_call_at,company,email,linkedin_url,job_title,website,industry'

    let q = supabase
      .from(t('leads'))
      .select(COLS, { count: 'exact' })
      .neq('status', 'archived')
      .order(sortKey, { ascending: sortDir === 'asc' })
      .range(from, to)

    if (statusFilter !== 'all') q = q.eq('status', statusFilter)
    if (search.trim())          q = q.or(`name.ilike.%${search}%,phone.ilike.%${search}%`)

    const { data, count } = await q
    let leads = data || []

    // Callback-scheduled leadekhez a prospect által KÉRT időpont (callback_local + tz)
    // az own_callback_requested táblából (migration-005, own-only).
    const cbIds = leads.filter(r => r.status === 'callback_scheduled').map(r => r.id)
    if (cbIds.length) {
      const { data: cbs } = await supabase
        .from(t('callback_requested'))
        .select('lead_id,callback_local,timezone,callback_at')
        .in('lead_id', cbIds)
        .in('status', ['scheduled', 'calling'])
      const byLead = {}
      ;(cbs || []).forEach(c => { if (!byLead[c.lead_id]) byLead[c.lead_id] = c })
      leads = leads.map(r => (byLead[r.id] ? { ...r, _callback: byLead[r.id] } : r))
    }

    setRows(leads)
    setTotal(count || 0)
    setLoading(false)
  }, [page, pageSize, sortKey, sortDir, statusFilter, search])

  useEffect(() => { setPage(1) }, [search, statusFilter, sortKey, sortDir, pageSize])
  useEffect(() => { fetchLeads() }, [fetchLeads])

  // Clear bulk selection whenever the visible set changes (page/filter/sort).
  useEffect(() => { setSelectedIds(new Set()) }, [page, pageSize, statusFilter, search, sortKey, sortDir])

  // Restore active import job on mount (if user reloaded the page mid-import).
  useEffect(() => {
    const id = getActiveJobId()
    if (!id) return
    let cancelled = false
    fetchJob(id).then(job => {
      if (cancelled) return
      if (!job) {
        setActiveJobId(null)
        return
      }
      if (isActiveStatus(job.status)) {
        setActiveJob(job)
      } else {
        setActiveJobId(null)
      }
    })
    return () => { cancelled = true }
  }, [])

  // Subscribe to import_jobs UPDATEs for the active job.
  useEffect(() => {
    if (!activeJob?.id) return

    const channel = supabase
      .channel(`import-job-${activeJob.id}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: t('import_jobs'),
        filter: `id=eq.${activeJob.id}`,
      }, payload => {
        const next = payload.new
        if (!next) return
        setActiveJob(next)

        if (next.status === 'completed') {
          toast.success(
            `Import done — ${next.imported_count} imported, ` +
            `${next.duplicate_count} duplicate, ` +
            `${next.suppressed_count} suppressed, ` +
            `${next.invalid_count} invalid`,
            { duration: 8000 }
          )
          setActiveJobId(null)
          setActiveJob(null)
          fetchLeads()
        } else if (next.status === 'failed') {
          toast.error(`Import failed: ${next.error_message || 'Unknown error'}`, { duration: 8000 })
          setActiveJobId(null)
          setActiveJob(null)
        }
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [activeJob?.id, fetchLeads])

  function handleSort(key) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

  async function archiveLead(id) {
    const { error } = await supabase.from(t('leads')).update({ status: 'archived' }).eq('id', id)
    if (error) toast.error('Failed to archive lead')
    else { toast.success('Lead archived'); fetchLeads() }
  }

  // ── Bulk selection (archive multiple at once) ──
  const allOnPageSelected  = rows.length > 0 && rows.every(r => selectedIds.has(r.id))
  const someOnPageSelected = rows.some(r => selectedIds.has(r.id))

  function toggleOne(id) {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }
  function toggleAllOnPage() {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (allOnPageSelected) rows.forEach(r => next.delete(r.id))
      else rows.forEach(r => next.add(r.id))
      return next
    })
  }
  async function bulkArchive() {
    const ids = [...selectedIds]
    if (!ids.length) return
    const { error } = await supabase.from(t('leads')).update({ status: 'archived' }).in('id', ids)
    if (error) toast.error('Failed to archive leads')
    else {
      toast.success(`${ids.length} lead${ids.length !== 1 ? 's' : ''} archived`)
      setSelectedIds(new Set())
      fetchLeads()
    }
  }

  function parseFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onerror = () => reject(new Error('Could not read file'))
      reader.onload = (ev) => {
        try {
          let rows = []
          if (file.name.endsWith('.csv')) {
            const text = ev.target.result
            const lines = text.split('\n').filter(Boolean)
            const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/ /g, '_'))
            rows = lines.slice(1).map(line => {
              const vals = line.split(',')
              return Object.fromEntries(headers.map((h, i) => [h, vals[i]?.trim() || '']))
            })
          } else {
            const wb = XLSX.read(ev.target.result, { type: 'array' })
            const ws = wb.Sheets[wb.SheetNames[0]]
            rows = XLSX.utils.sheet_to_json(ws)
          }
          resolve(rows)
        } catch (err) {
          reject(err)
        }
      }
      if (file.name.endsWith('.csv')) reader.readAsText(file)
      else reader.readAsArrayBuffer(file)
    })
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (importInProgress) {
      toast.error('An import is already in progress')
      return
    }

    setParsingFile(true)
    let rows = []
    try {
      rows = await parseFile(file)
    } catch {
      toast.error('Could not parse the file. Check format.')
      setParsingFile(false)
      return
    }

    if (!rows.length) {
      toast.error('The file appears to be empty')
      setParsingFile(false)
      return
    }

    let job
    try {
      job = await createImportJob(rows.length)
    } catch {
      toast.error('Could not start import. Try again.')
      setParsingFile(false)
      return
    }

    setActiveJobId(job.id)
    setActiveJob(job)
    setParsingFile(false)
    toast.info(`Started import of ${rows.length} lead(s)`, { duration: 4000 })

    try {
      const url = import.meta.env.VITE_N8N_IMPORT_URL
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rows,
          job_id: job.id,
          total_rows: rows.length,
        }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
    } catch (err) {
      const msg = err?.message || 'Network error'
      await markJobFailed(job.id, `Could not reach import service: ${msg}`)
      // The realtime subscription will pick up the failure and toast.
    }
  }

  const statuses = ['all', ...Object.keys(STATUS_LABELS).filter(s => s !== 'archived')]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>

      {/* ── Page header ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 30, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em', lineHeight: 1.1 }}>
            Calling List
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 8 }}>
            {total} lead{total !== 1 ? 's' : ''}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFileUpload} />
          <Button
            variant="outline"
            onClick={() => fileRef.current?.click()}
            disabled={parsingFile || importInProgress}
            title={importInProgress ? 'An import is already in progress' : undefined}
            style={{ height: 44, padding: '0 20px', fontSize: 13, gap: 8, whiteSpace: 'nowrap' }}
          >
            {parsingFile
              ? <><Loader2 size={14} className="animate-spin" /> Reading file…</>
              : importInProgress
                ? <><Loader2 size={14} className="animate-spin" /> Import running…</>
                : <><Upload size={14} /> Import CSV / Excel</>}
          </Button>
        </div>
      </div>

      {/* Import progress card (only while a job is active) */}
      <AnimatePresence>
        {activeJob && (
          <ImportProgressCard key={activeJob.id} job={activeJob} />
        )}
      </AnimatePresence>

      {/* ── Filters ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        {/* Search */}
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <Input
            type="text"
            placeholder="Search name, phone, email…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: 42, width: 300 }}
          />
        </div>

        {/* Status filter tabs */}
        <div style={{
          display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4,
          padding: 5,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-default)',
          borderRadius: 14,
        }}>
          {statuses.map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              style={{
                padding: '8px 14px',
                borderRadius: 10,
                fontSize: 12, fontWeight: 600,
                cursor: 'pointer', border: 'none',
                whiteSpace: 'nowrap',
                transition: 'all 0.15s',
                background: statusFilter === s ? 'var(--blue)' : 'transparent',
                color: statusFilter === s ? '#fff' : 'var(--text-muted)',
                boxShadow: statusFilter === s ? '0 2px 8px var(--blue-glow)' : 'none',
              }}
            >
              {s === 'all' ? 'All' : STATUS_LABELS[s]}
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

      {/* ── Bulk action bar ── */}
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
          <Button variant="destructive" size="sm" onClick={bulkArchive} style={{ height: 36, padding: '0 16px', gap: 8 }}>
            <Archive size={14} /> Archive selected
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())} style={{ height: 36, padding: '0 12px' }}>
            Clear
          </Button>
        </div>
      )}

      {/* ── Table ── */}
      <div className="premium-table-container">
        {loading ? (
          <div style={{ padding: '80px 0', textAlign: 'center', fontSize: 14, color: 'var(--text-muted)' }} className="animate-pulse">
            Loading leads…
          </div>
        ) : rows.length === 0 ? (
          <div style={{ padding: '80px 0', textAlign: 'center', fontSize: 14, color: 'var(--text-muted)' }}>
            No leads found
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
                      checked={allOnPageSelected}
                      indeterminate={someOnPageSelected}
                      onChange={toggleAllOnPage}
                      ariaLabel="Select all leads on this page"
                    />
                  </th>
                  {COLUMNS.map(col => (
                    <th
                      key={col.key}
                      onClick={() => col.sortable && handleSort(col.key)}
                      style={{
                        padding: '16px 20px',
                        textAlign: 'left', fontSize: 12, fontWeight: 700,
                        color: 'var(--text-secondary)', whiteSpace: 'nowrap',
                        letterSpacing: '0.04em', textTransform: 'uppercase',
                        cursor: col.sortable ? 'pointer' : 'default',
                        userSelect: 'none',
                        position: 'sticky', top: 0, zIndex: 10,
                        background: 'var(--bg-elevated)',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {col.label}
                        {col.sortable && sortKey === col.key && (
                          sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />
                        )}
                      </span>
                    </th>
                  ))}
                  <th style={{
                    padding: '16px 20px', textAlign: 'left', fontSize: 12, fontWeight: 700,
                    color: 'var(--text-secondary)', letterSpacing: '0.04em', textTransform: 'uppercase',
                    position: 'sticky', top: 0, zIndex: 10, background: 'var(--bg-elevated)',
                  }}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <motion.tr
                    key={row.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.008 }}
                    style={{ borderBottom: '1px solid var(--border-subtle)' }}
                    className="hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    <td style={{ padding: '20px 20px', width: 44 }}>
                      <Checkbox
                        checked={selectedIds.has(row.id)}
                        onChange={() => toggleOne(row.id)}
                        ariaLabel={`Select ${row.name}`}
                      />
                    </td>
                    <td style={{ padding: '20px 20px', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>{row.name}</td>
                    <td style={{ padding: '20px 20px', color: 'var(--text-secondary)', fontWeight: 500, whiteSpace: 'nowrap' }}>{row.phone}</td>
                    <td style={{ padding: '20px 20px', color: 'var(--text-secondary)', fontWeight: 500, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={row.company || ''}>
                      {row.company || <span style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontWeight: 400 }}>—</span>}
                    </td>
                    <td style={{ padding: '20px 20px', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                      {row.linkedin_url ? (
                        <a
                          href={row.linkedin_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={row.linkedin_url}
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
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                        <Badge variant={row.status || 'pending'}>{STATUS_LABELS[row.status] || row.status}</Badge>
                        {row.status === 'callback_scheduled' && (row._callback?.callback_local || row.next_call_at) && (
                          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>
                            {row._callback?.callback_local
                              ? `${row._callback.callback_local}${row._callback.timezone ? ` · ${row._callback.timezone.split('/').pop().replace(/_/g, ' ')}` : ''}`
                              : new Date(row.next_call_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '20px 20px', fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {new Date(row.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                    <td style={{ padding: '20px 20px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Button variant="outline" size="icon_sm" onClick={() => setEditLead(row)} title="Edit">
                          <Pencil size={13} />
                        </Button>
                        <Button variant="destructive" size="icon_sm" onClick={() => archiveLead(row.id)} title="Archive">
                          <Archive size={13} />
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
        {!loading && total > 0 && (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '16px 24px',
            borderTop: '1px solid var(--border-subtle)',
          }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Page {page} of {totalPages} · {total} total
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

      {editLead && <EditLeadModal lead={editLead} onClose={() => setEditLead(null)} onSuccess={fetchLeads} />}
    </div>
  )
}
