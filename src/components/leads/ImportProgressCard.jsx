import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Loader2, CheckCircle2, XCircle, AlertTriangle, Ban } from 'lucide-react'

function formatElapsed(ms) {
  if (!ms || ms < 0) return '0s'
  const totalSec = Math.floor(ms / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  if (m === 0) return `${s}s`
  return `${m}m ${s}s`
}

function MiniStat({ icon: Icon, label, value, color }) {
  const colorVar = {
    green: 'var(--green)',
    amber: 'var(--amber)',
    red:   'var(--red)',
    muted: 'var(--text-muted)',
  }[color] || 'var(--text-muted)'

  const bgVar = {
    green: 'var(--green-soft)',
    amber: 'var(--amber-soft)',
    red:   'var(--red-soft)',
    muted: 'var(--bg-elevated)',
  }[color] || 'var(--bg-elevated)'

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '10px 14px',
      background: bgVar,
      borderRadius: 10,
      flex: 1,
      minWidth: 0,
    }}>
      <Icon size={15} style={{ color: colorVar, flexShrink: 0 }} />
      <div style={{ minWidth: 0 }}>
        <p style={{ fontSize: 17, fontWeight: 700, color: colorVar, lineHeight: 1 }}>
          {value}
        </p>
        <p style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: 4 }}>
          {label}
        </p>
      </div>
    </div>
  )
}

export default function ImportProgressCard({ job }) {
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  if (!job) return null

  const total = job.total_rows || 0
  const processed = job.processed_count || 0
  const pct = total > 0 ? Math.min(100, Math.round((processed / total) * 100)) : 0

  const startedMs = job.created_at ? new Date(job.created_at).getTime() : now
  const elapsed = now - startedMs

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--blue-border)',
        borderRadius: 16,
        padding: '20px 24px',
        boxShadow: '0 4px 16px var(--blue-glow)',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'var(--blue-soft)',
            color: 'var(--blue)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            <Loader2 size={16} className="animate-spin" />
          </div>
          <div>
            <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
              Importing leads
            </p>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              You can browse the app — we'll notify you when it's done
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexShrink: 0 }}>
          <span style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
            {processed}
          </span>
          <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-muted)' }}>
            / {total}
          </span>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--blue)', marginLeft: 6 }}>
            {pct}%
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{
        height: 8,
        borderRadius: 99,
        background: 'var(--bg-elevated)',
        overflow: 'hidden',
        position: 'relative',
      }}>
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          style={{
            height: '100%',
            background: 'linear-gradient(90deg, var(--blue), var(--green))',
            borderRadius: 99,
          }}
        />
      </div>

      {/* Mini stats */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <MiniStat icon={CheckCircle2}  label="Imported"   value={job.imported_count   || 0} color="green" />
        <MiniStat icon={Ban}            label="Duplicate"  value={job.duplicate_count  || 0} color="muted" />
        <MiniStat icon={AlertTriangle}  label="Suppressed" value={job.suppressed_count || 0} color="amber" />
        <MiniStat icon={XCircle}        label="Invalid"    value={job.invalid_count    || 0} color="red"   />
      </div>

      {/* Footer */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 11, color: 'var(--text-muted)' }}>
        <span>Started {formatElapsed(elapsed)} ago</span>
        <span style={{ fontFamily: 'monospace', fontSize: 10, opacity: 0.7 }}>
          {job.id?.slice(0, 8)}
        </span>
      </div>
    </motion.div>
  )
}
