import { useEffect, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Search, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, RotateCcw, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { t } from '../lib/tableName'
import { Input } from '../components/ui/input'
import { Button } from '../components/ui/button'
import { toast } from 'sonner'
import { Badge } from '../components/ui/badge'
import Checkbox from '../components/ui/Checkbox'
import UnarchiveConfirmModal from '../components/leads/UnarchiveConfirmModal'
import DeleteConfirmModal from '../components/leads/DeleteConfirmModal'
import DeleteOpportunityModal from '../components/leads/DeleteOpportunityModal'

const PAGE_SIZE_OPTIONS = [100, 250, 500]

const TABS = [
  { id: 'opportunities', label: 'Opportunities' },
  { id: 'calling',       label: 'Calling List' },
]

const STATUS_LABELS = {
  pending:         'Pending',
  in_progress:     'In Progress',
  pending_retry:   'Pending Retry',
  do_not_contact:  'Do Not Contact',
  bad_data:        'Bad Data',
  no_answer:       'No Answer',
  not_interested:  'Not Interested',
  converted:       'Converted',
  archived:        'Archived',
}

const FOLLOW_LABELS = {
  waiting_callback: 'Waiting Callback',
  done:             'Done',
}

const LEAD_COLUMNS = [
  { key: 'name',       label: 'Name',        sortable: true  },
  { key: 'phone',      label: 'Phone',       sortable: false },
  { key: 'status',     label: 'Last Status', sortable: true  },
  { key: 'created_at', label: 'Added',       sortable: true  },
  { key: 'actions',    label: '',            sortable: false },
]

const OPP_COLUMNS = [
  { key: 'name',          label: 'Name',     sortable: true  },
  { key: 'phone',         label: 'Phone',    sortable: false },
  { key: 'tier',          label: 'Tier',     sortable: true  },
  { key: 'archived_at',   label: 'Archived', sortable: true  },
  { key: 'actions',       label: '',         sortable: false },
]

const OPP_COLS = 'id,lead_id,name,phone,tier,follow_up_status,lead_company,archived_at,created_at'
const LEAD_COLS = 'id,name,phone,source,status,retry_count,last_called_at,platform_call_id,created_at,last_disconnection_reason,archived_at,next_call_at'

export default function Archive() {
  const [tab,       setTab]       = useState('opportunities')
  const [rows,      setRows]      = useState([])
  const [total,     setTotal]     = useState(0)
  const [loading,   setLoading]   = useState(true)
  const [search,    setSearch]    = useState('')
  const [sortKey,   setSortKey]   = useState('archived_at')
  const [sortDir,   setSortDir]   = useState('desc')
  const [page,      setPage]      = useState(1)
  const [pageSize,  setPageSize]  = useState(100)
  const [unarchiveLead, setUnarchiveLead] = useState(null)
  const [deleteLeads,   setDeleteLeads]   = useState(null)
  const [deleteOpps,    setDeleteOpps]    = useState(null)
  const [selectedIds,   setSelectedIds]   = useState(() => new Set())

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const isOpp = tab === 'opportunities'

  const fetchRows = useCallback(async () => {
    setLoading(true)
    const from = (page - 1) * pageSize
    const to   = from + pageSize - 1
    const sort = sortKey === 'archived_at' && !isOpp ? 'created_at' : sortKey

    let q
    if (isOpp) {
      q = supabase
        .from(t('conversions'))
        .select(OPP_COLS, { count: 'exact' })
        .not('archived_at', 'is', null)
        .order(sort, { ascending: sortDir === 'asc' })
        .range(from, to)
      if (search.trim()) q = q.or(`name.ilike.%${search}%,phone.ilike.%${search}%,lead_company.ilike.%${search}%`)
    } else {
      q = supabase
        .from(t('leads'))
        .select(LEAD_COLS, { count: 'exact' })
        .eq('status', 'archived')
        .order(sort, { ascending: sortDir === 'asc' })
        .range(from, to)
      if (search.trim()) q = q.or(`name.ilike.%${search}%,phone.ilike.%${search}%`)
    }

    const { data, count } = await q
    setRows(data || [])
    setTotal(count || 0)
    setLoading(false)
  }, [page, pageSize, sortKey, sortDir, search, isOpp])

  useEffect(() => { setPage(1); setSortKey('archived_at'); setSortDir('desc') }, [tab])
  useEffect(() => { setPage(1) }, [search, sortKey, sortDir, pageSize])
  useEffect(() => { fetchRows() }, [fetchRows])
  useEffect(() => { setSelectedIds(new Set()) }, [page, pageSize, search, sortKey, sortDir, tab])

  function handleSort(key) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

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

  async function bulkUnarchiveLeads() {
    const ids = [...selectedIds]
    if (!ids.length) return
    const { error } = await supabase
      .from(t('leads'))
      .update({ status: 'pending', archived_at: null })
      .in('id', ids)
    if (error) toast.error('Failed to un-archive leads')
    else {
      toast.success(`${ids.length} lead${ids.length !== 1 ? 's' : ''} un-archived`)
      setSelectedIds(new Set())
      fetchRows()
    }
  }

  async function bulkUnarchiveOpps() {
    const ids = [...selectedIds]
    if (!ids.length) return
    const { error } = await supabase
      .from(t('conversions'))
      .update({ archived_at: null })
      .in('id', ids)
    if (error) toast.error('Failed to un-archive opportunities')
    else {
      toast.success(`${ids.length} opportunit${ids.length !== 1 ? 'ies' : 'y'} un-archived`)
      setSelectedIds(new Set())
      fetchRows()
    }
  }

  async function unarchiveOpp(row) {
    const { error } = await supabase
      .from(t('conversions'))
      .update({ archived_at: null })
      .eq('id', row.id)
    if (error) toast.error('Failed to un-archive opportunity')
    else {
      toast.success('Opportunity restored to Queue and Board')
      fetchRows()
    }
  }

  const columns = isOpp ? OPP_COLUMNS : LEAD_COLUMNS

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>

      <div>
        <h1 style={{ fontSize: 30, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em', lineHeight: 1.1 }}>
          Archive
        </h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 8 }}>
          {total} archived {isOpp ? `opportunit${total !== 1 ? 'ies' : 'y'}` : `lead${total !== 1 ? 's' : ''}`} · Un-archive to restore
        </p>
      </div>

      <div style={{
        display: 'flex', alignItems: 'center', gap: 4,
        padding: 5, background: 'var(--bg-elevated)',
        border: '1px solid var(--border-default)', borderRadius: 14,
        alignSelf: 'flex-start',
      }}>
        {TABS.map(item => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            style={{
              padding: '8px 18px', borderRadius: 10,
              fontSize: 13, fontWeight: 600, cursor: 'pointer',
              border: 'none', transition: 'all 0.15s', whiteSpace: 'nowrap',
              background: tab === item.id ? 'var(--blue)' : 'transparent',
              color: tab === item.id ? '#fff' : 'var(--text-muted)',
              boxShadow: tab === item.id ? '0 2px 8px var(--blue-glow)' : 'none',
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <Input
            type="text"
            placeholder={isOpp ? 'Search name, phone, company…' : 'Search name, phone…'}
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: 42, width: 300 }}
          />
        </div>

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
          <Button size="sm" onClick={isOpp ? bulkUnarchiveOpps : bulkUnarchiveLeads} style={{ height: 36, padding: '0 16px', gap: 8 }}>
            <RotateCcw size={14} /> Un-archive selected
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => isOpp ? setDeleteOpps(rows.filter(r => selectedIds.has(r.id))) : setDeleteLeads(rows.filter(r => selectedIds.has(r.id)))}
            style={{ height: 36, padding: '0 16px', gap: 8 }}
          >
            <Trash2 size={14} /> Delete selected
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())} style={{ height: 36, padding: '0 12px' }}>
            Clear
          </Button>
        </div>
      )}

      <div className="premium-table-container">
        {loading ? (
          <div style={{ padding: '80px 0', textAlign: 'center', fontSize: 14, color: 'var(--text-muted)' }} className="animate-pulse">
            Loading archive…
          </div>
        ) : rows.length === 0 ? (
          <div style={{ padding: '80px 0', textAlign: 'center', fontSize: 14, color: 'var(--text-muted)' }}>
            {isOpp ? 'No archived opportunities' : 'No archived leads found'}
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
                      ariaLabel="Select all on this page"
                    />
                  </th>
                  {columns.map(col => (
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
                    {isOpp ? (
                      <>
                        <td style={{ padding: '20px 20px' }}>
                          <Badge variant={row.tier || 'default'}>{row.tier === 'high_intent' ? 'High-Intent' : row.tier === 'active_interest' ? 'Active-Interest' : (FOLLOW_LABELS[row.follow_up_status] || row.tier || '—')}</Badge>
                        </td>
                        <td style={{ padding: '20px 20px', fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {row.archived_at ? new Date(row.archived_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                        </td>
                      </>
                    ) : (
                      <>
                        <td style={{ padding: '20px 20px' }}>
                          <Badge variant={row.status || 'archived'}>{STATUS_LABELS[row.status] || row.status}</Badge>
                        </td>
                        <td style={{ padding: '20px 20px', fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {new Date(row.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </td>
                      </>
                    )}
                    <td style={{ padding: '20px 20px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <button
                          onClick={() => isOpp ? unarchiveOpp(row) : setUnarchiveLead(row)}
                          title="Un-archive"
                          aria-label="Un-archive"
                          style={{
                            width: 34, height: 34, borderRadius: 10,
                            background: 'var(--bg-elevated)',
                            border: '1px solid var(--border-default)',
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            color: 'var(--text-muted)', cursor: 'pointer',
                            transition: 'all 0.15s',
                          }}
                          onMouseEnter={e => {
                            e.currentTarget.style.color = 'var(--blue)'
                            e.currentTarget.style.borderColor = 'var(--blue-border)'
                            e.currentTarget.style.background = 'var(--blue-soft)'
                          }}
                          onMouseLeave={e => {
                            e.currentTarget.style.color = 'var(--text-muted)'
                            e.currentTarget.style.borderColor = 'var(--border-default)'
                            e.currentTarget.style.background = 'var(--bg-elevated)'
                          }}
                        >
                          <RotateCcw size={14} strokeWidth={2} />
                        </button>
                        <button
                          onClick={() => isOpp ? setDeleteOpps([row]) : setDeleteLeads([row])}
                          title="Delete permanently"
                          aria-label="Delete permanently"
                          style={{
                            width: 34, height: 34, borderRadius: 10,
                            background: 'var(--bg-elevated)',
                            border: '1px solid var(--border-default)',
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            color: 'var(--text-muted)', cursor: 'pointer',
                            transition: 'all 0.15s',
                          }}
                          onMouseEnter={e => {
                            e.currentTarget.style.color = 'var(--red, #ef4444)'
                            e.currentTarget.style.borderColor = 'var(--red-border, rgba(239,68,68,0.35))'
                            e.currentTarget.style.background = 'var(--red-soft, rgba(239,68,68,0.10))'
                          }}
                          onMouseLeave={e => {
                            e.currentTarget.style.color = 'var(--text-muted)'
                            e.currentTarget.style.borderColor = 'var(--border-default)'
                            e.currentTarget.style.background = 'var(--bg-elevated)'
                          }}
                        >
                          <Trash2 size={14} strokeWidth={2} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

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

      {unarchiveLead && (
        <UnarchiveConfirmModal
          lead={unarchiveLead}
          onClose={() => setUnarchiveLead(null)}
          onSuccess={fetchRows}
        />
      )}

      {deleteLeads && deleteLeads.length > 0 && (
        <DeleteConfirmModal
          leads={deleteLeads}
          onClose={() => setDeleteLeads(null)}
          onSuccess={() => { fetchRows(); setSelectedIds(new Set()) }}
        />
      )}

      {deleteOpps && deleteOpps.length > 0 && (
        <DeleteOpportunityModal
          rows={deleteOpps}
          onClose={() => setDeleteOpps(null)}
          onSuccess={() => { fetchRows(); setSelectedIds(new Set()) }}
        />
      )}
    </div>
  )
}
