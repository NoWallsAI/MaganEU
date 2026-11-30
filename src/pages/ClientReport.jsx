import { useCallback, useEffect, useMemo, useState } from 'react'
import { Calendar, DollarSign, Loader2, PhoneCall } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { t } from '../lib/tableName'
import { useIsReportAdmin } from '../hooks/useIsReportAdmin'
import StatCard from '../components/ui/StatCard'
import { Button } from '../components/ui/button'
import WhatHappened from '../components/report/WhatHappened'
import InvoiceList from '../components/report/InvoiceList'
import {
  currentMonthValue,
  currentYear,
  customRange,
  formatInt,
  formatMoney,
  monthRange,
  rangeToRpc,
  yearOptions,
  yearRange,
} from '../lib/clientReport'

const TWILIO_RATE = parseFloat(import.meta.env.VITE_TWILIO_RATE || '0')
const COST_MARKUP = parseFloat(import.meta.env.VITE_COST_MARKUP || '1')

const MODES = [
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
  { id: 'custom', label: 'Custom' },
]

const pill = (active) => ({
  padding: '8px 18px',
  borderRadius: 10,
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  border: 'none',
  transition: 'all 0.15s',
  background: active ? 'var(--blue)' : 'transparent',
  color: active ? '#fff' : 'var(--text-muted)',
  boxShadow: active ? '0 2px 8px var(--blue-glow)' : 'none',
  whiteSpace: 'nowrap',
})

const dateField = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-default)',
  borderRadius: 12,
  padding: '0 16px',
  height: 44,
}

const dateInput = {
  background: 'transparent',
  fontSize: 13,
  color: 'var(--text-primary)',
  outline: 'none',
  border: 'none',
  width: 140,
}

export default function ClientReport() {
  const { isAdmin, ready } = useIsReportAdmin()
  const [mode, setMode] = useState('month')
  const [monthValue, setMonthValue] = useState(currentMonthValue())
  const [yearValue, setYearValue] = useState(currentYear())
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [stats, setStats] = useState(null)
  const [reports, setReports] = useState([])
  const [files, setFiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState(null)
  const [missing, setMissing] = useState(false)

  const range = useMemo(() => {
    if (mode === 'month') return monthRange(monthValue)
    if (mode === 'year') return yearRange(yearValue)
    return customRange(customFrom, customTo)
  }, [mode, monthValue, yearValue, customFrom, customTo])

  const load = useCallback(async () => {
    if (!range) {
      setStats(null)
      setReports([])
      setFiles([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    const { p_from, p_to } = rangeToRpc(range)

    const [statsRes, reportsRes] = await Promise.all([
      supabase.rpc(t('performance_stats'), { p_from, p_to }),
      supabase
        .from(t('client_reports'))
        .select('*')
        .lte('period_start', range.to)
        .gte('period_end', range.from)
        .order('period_start', { ascending: false }),
    ])

    if (reportsRes.error) {
      const msg = reportsRes.error.message || ''
      if (msg.includes('does not exist') || reportsRes.error.code === '42P01' || reportsRes.error.code === 'PGRST205') {
        setMissing(true)
      } else {
        setError(msg)
      }
      setReports([])
      setFiles([])
      setStats(statsRes.data || null)
      setLoading(false)
      return
    }

    setMissing(false)
    setStats(statsRes.data || null)
    const rows = reportsRes.data || []
    setReports(rows)

    if (rows.length) {
      const { data: fileRows, error: fileErr } = await supabase
        .from(t('client_report_files'))
        .select('*')
        .in('report_id', rows.map(r => r.id))
        .order('created_at', { ascending: false })
      if (fileErr) setError(fileErr.message)
      setFiles(fileRows || [])
    } else {
      setFiles([])
    }
    setLoading(false)
  }, [range])

  useEffect(() => { load() }, [load])

  async function createReport() {
    if (!range || mode === 'year') return
    setCreating(true)
    setError(null)
    const { error: err } = await supabase.from(t('client_reports')).insert({
      period_kind: mode === 'month' ? 'month' : 'custom',
      period_start: range.from,
      period_end: range.to,
      body: '',
      status: 'draft',
    })
    setCreating(false)
    if (err) {
      setError(err.message)
      return
    }
    await load()
  }

  async function saveBody(id, body) {
    const { error: err } = await supabase
      .from(t('client_reports'))
      .update({ body, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (err) {
      setError(err.message)
      throw err
    }
    await load()
  }

  async function publish(id, status) {
    const { error: err } = await supabase
      .from(t('client_reports'))
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (err) {
      setError(err.message)
      throw err
    }
    await load()
  }

  const hasMonthShell = mode === 'month' && reports.some(r => r.period_kind === 'month' && String(r.period_start).slice(0, 10) === range?.from)
  const canCreate = isAdmin && range && mode !== 'year' && (mode === 'custom' || !hasMonthShell)

  const filesByReport = useMemo(() => {
    const map = {}
    for (const f of files) {
      if (!map[f.report_id]) map[f.report_id] = []
      map[f.report_id].push(f)
    }
    return map
  }, [files])

  const retellCost = (stats?.retell_cost_usd || 0) / 100
  const twilioCost = (stats?.answered_minutes || 0) * TWILIO_RATE
  const totalCost  = Math.round((retellCost + twilioCost) * COST_MARKUP * 100) / 100
  const conversions = (stats?.hi_intent || 0) + (stats?.active || 0)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">
            Report
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-2">
            Live results for the selected period, plus notes and invoices
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div style={{
            display: 'flex', alignItems: 'center', gap: 4,
            padding: 5,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-default)',
            borderRadius: 14,
          }}>
            {MODES.map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                style={pill(mode === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {mode === 'month' && (
            <div style={dateField}>
              <Calendar size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              <input
                type="month"
                value={monthValue}
                onChange={e => setMonthValue(e.target.value)}
                style={dateInput}
              />
            </div>
          )}

          {mode === 'year' && (
            <div style={dateField}>
              <Calendar size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              <select
                value={yearValue}
                onChange={e => setYearValue(Number(e.target.value))}
                style={{ ...dateInput, width: 100 }}
              >
                {yearOptions().map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          )}

          {mode === 'custom' && (
            <>
              <div style={dateField}>
                <Calendar size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                <input
                  type="date"
                  value={customFrom}
                  onChange={e => setCustomFrom(e.target.value)}
                  style={dateInput}
                />
              </div>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>to</span>
              <div style={dateField}>
                <Calendar size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                <input
                  type="date"
                  value={customTo}
                  onChange={e => setCustomTo(e.target.value)}
                  style={dateInput}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {missing && (
        <p style={{ fontSize: 14, color: 'var(--amber)' }}>
          Report is not set up on this database yet. Run migration 020.
        </p>
      )}
      {error && <p style={{ fontSize: 14, color: 'var(--red)' }}>{error}</p>}

      {!range && mode === 'custom' && (
        <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>
          Pick a start and end date.
        </p>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-7">
        <StatCard label="Total call"  value={formatInt(stats?.total)}     icon={PhoneCall}  color="blue"  delay={0} />
        <StatCard label="Answered"    value={formatInt(stats?.answered)}  icon={PhoneCall}  color="green" delay={0.05} />
        <StatCard label="Conversions" value={formatInt(conversions)}      icon={Calendar}   color="blue"  delay={0.10} />
        <StatCard label="Total Cost"  value={formatMoney(totalCost)}      icon={DollarSign} color="amber" delay={0.15} />
      </div>

      {loading && (
        <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading period...</div>
      )}

      {!loading && range && reports.length === 0 && (
        <div style={{
          padding: '36px 32px',
          borderRadius: 20,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-default)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}>
          <p style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)' }}>
            No report for this {mode === 'custom' ? 'range' : mode} yet.
          </p>
          <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            {isAdmin
              ? (mode === 'year'
                ? 'Year view lists monthly notes. Open a month to create one.'
                : `Create ${range.label} as a draft. Publish when the customer should see it.`)
              : 'Nothing is published for this period.'}
          </p>
          {canCreate && (
            <div>
              <Button type="button" onClick={createReport} disabled={creating}>
                {creating ? <Loader2 size={16} className="animate-spin" /> : null}
                Create {range.label}
              </Button>
            </div>
          )}
        </div>
      )}

      {reports.map(report => (
        <div key={report.id} style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <WhatHappened
            report={report}
            isAdmin={isAdmin}
            onSave={saveBody}
            onPublish={publish}
          />
          <InvoiceList
            reportId={report.id}
            files={filesByReport[report.id] || []}
            isAdmin={isAdmin}
            onChanged={load}
          />
        </div>
      ))}

      {ready && canCreate && reports.length > 0 && mode === 'custom' && (
        <div>
          <Button type="button" variant="outline" onClick={createReport} disabled={creating}>
            Add another report for this range
          </Button>
        </div>
      )}
    </div>
  )
}
