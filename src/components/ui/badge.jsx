import { cn } from '../../lib/utils'

const BADGE_STYLES = {
  /* Tier */
  high_intent:
    'bg-[var(--green-soft)] text-[var(--green)] border-[var(--green-border)]',
  active_interest:
    'bg-[var(--blue-soft)] text-[var(--blue)] border-[var(--blue-border)]',
  non_counted:
    'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-default)]',

  /* Priority */
  high_priority:
    'bg-[var(--red-soft)] text-[var(--red)] border-[var(--red-border)]',
  medium_priority:
    'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber-border)]',
  low_priority:
    'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-default)]',

  /* Lead status */
  pending:
    'bg-[var(--blue-soft)] text-[var(--blue)] border-[var(--blue-border)]',
  in_progress:
    'bg-[var(--green-soft)] text-[var(--green)] border-[var(--green-border)]',
  pending_retry:
    'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber-border)]',
  converted:
    'bg-[var(--green-soft)] text-[var(--green)] border-[var(--green-border)]',
  not_interested:
    'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-default)]',
  no_answer:
    'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-default)]',
  do_not_contact:
    'bg-[var(--red-soft)] text-[var(--red)] border-[var(--red-border)]',
  bad_data:
    'bg-[var(--red-soft)] text-[var(--red)] border-[var(--red-border)]',
  callback_scheduled:
    'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber-border)]',
  archived:
    'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-default)]',

  /* Generic */
  success:
    'bg-[var(--green-soft)] text-[var(--green)] border-[var(--green-border)]',
  destructive:
    'bg-[var(--red-soft)] text-[var(--red)] border-[var(--red-border)]',
  warning:
    'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber-border)]',
  default:
    'bg-[var(--blue-soft)] text-[var(--blue)] border-[var(--blue-border)]',
  outline:
    'bg-transparent text-[var(--text-secondary)] border-[var(--border-default)]',

  /* Follow-up status */
  waiting_callback:
    'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber-border)]',
  done:
    'bg-[var(--green-soft)] text-[var(--green)] border-[var(--green-border)]',
}

function Badge({ className, variant = 'default', children, ...props }) {
  const style = BADGE_STYLES[variant] || BADGE_STYLES.default
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md text-[11px] font-semibold border tracking-wide whitespace-nowrap',
        style,
        className
      )}
      style={{ padding: '5px 10px', ...props.style }}
      {...props}
    >
      {children}
    </span>
  )
}

export { Badge, BADGE_STYLES }
