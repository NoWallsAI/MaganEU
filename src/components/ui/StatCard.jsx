import { motion } from 'framer-motion'
import { cn } from '../../lib/utils'

const COLOR_SCHEMES = {
  green: {
    icon:   'bg-[var(--green-soft)] text-[var(--green)]',
    value:  'text-[var(--green)]',
    border: 'border-[var(--green-border)]',
    glow:   'hover:shadow-[0_6px_32px_var(--green-glow)]',
  },
  red: {
    icon:   'bg-[var(--red-soft)] text-[var(--red)]',
    value:  'text-[var(--red)]',
    border: 'border-[var(--red-border)]',
    glow:   'hover:shadow-[0_6px_32px_var(--red-glow)]',
  },
  blue: {
    icon:   'bg-[var(--blue-soft)] text-[var(--blue)]',
    value:  'text-[var(--blue)]',
    border: 'border-[var(--blue-border)]',
    glow:   'hover:shadow-[0_6px_32px_var(--blue-glow)]',
  },
  amber: {
    icon:   'bg-[var(--amber-soft)] text-[var(--amber)]',
    value:  'text-[var(--amber)]',
    border: 'border-[var(--amber-border)]',
    glow:   'hover:shadow-[0_6px_32px_var(--amber-soft)]',
  },
  neutral: {
    icon:   'bg-[var(--bg-elevated)] text-[var(--text-muted)]',
    value:  'text-[var(--text-primary)]',
    border: 'border-[var(--border-default)]',
    glow:   'hover:shadow-[0_6px_32px_rgba(0,0,0,0.10)]',
  },
}

export default function StatCard({ label, value, sub, icon: Icon, color = 'neutral', delay = 0 }) {
  const scheme = COLOR_SCHEMES[color] || COLOR_SCHEMES.neutral

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.23, 1, 0.32, 1] }}
      className={cn(
        'rounded-2xl border bg-[var(--bg-surface)]',
        'transition-all duration-200 cursor-default',
        'hover:border-[var(--border-strong)] hover:-translate-y-0.5',
        scheme.border,
        scheme.glow,
      )}
      style={{ padding: '28px 28px 24px' }}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: 'var(--text-muted)',
          }}>
            {label}
          </p>
          <p className={cn('font-bold leading-none tracking-tight', scheme.value)}
             style={{ fontSize: 38 }}>
            {value ?? '—'}
          </p>
          {sub && (
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{sub}</p>
          )}
        </div>
        {Icon && (
          <div
            className={cn('rounded-xl flex items-center justify-center flex-shrink-0', scheme.icon)}
            style={{ width: 48, height: 48 }}
          >
            <Icon size={22} strokeWidth={1.8} />
          </div>
        )}
      </div>
    </motion.div>
  )
}
