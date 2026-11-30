import { Badge } from './badge'

const TIER_CONFIG = {
  high_intent:     { label: 'High-Intent',     variant: 'high_intent' },
  active_interest: { label: 'Active-Interest', variant: 'active_interest' },
  non_counted:     { label: 'Non-Counted',      variant: 'non_counted' },
}

export default function TierBadge({ tier }) {
  const cfg = TIER_CONFIG[tier] || TIER_CONFIG.non_counted
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>
}
