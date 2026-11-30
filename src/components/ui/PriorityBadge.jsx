import { Badge } from './badge'

const PRIORITY_CONFIG = {
  high:   { label: 'High',   variant: 'high_priority' },
  medium: { label: 'Medium', variant: 'medium_priority' },
  low:    { label: 'Low',    variant: 'low_priority' },
}

export default function PriorityBadge({ priority }) {
  const cfg = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.low
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>
}
