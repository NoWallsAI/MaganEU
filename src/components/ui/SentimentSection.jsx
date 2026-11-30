import { PieChart, Pie, Cell, Tooltip } from 'recharts'
import { Smile, Meh, Frown } from 'lucide-react'

const CHART_COLORS = {
  green: 'var(--chart-green)',
  amber: 'var(--chart-amber)',
  red:   'var(--chart-red)',
  muted: 'var(--chart-muted)',
}

const STAT_SCHEMES = {
  green: {
    icon:   'var(--green-soft)',
    iconColor: 'var(--green)',
    value:  'var(--green)',
    border: 'var(--green-border)',
  },
  amber: {
    icon:   'var(--amber-soft)',
    iconColor: 'var(--amber)',
    value:  'var(--amber)',
    border: 'var(--amber-border)',
  },
  red: {
    icon:   'var(--red-soft)',
    iconColor: 'var(--red)',
    value:  'var(--red)',
    border: 'var(--red-border)',
  },
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  return (
    <div style={{
      background: 'var(--bg-elevated)',
      border: '1px solid var(--border-default)',
      borderRadius: 12, padding: '8px 14px',
      fontSize: 13, boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
    }}>
      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.name}</span>
      <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>{item.value}</span>
    </div>
  )
}

function MiniStat({ label, value, total, color, icon: Icon }) {
  const scheme = STAT_SCHEMES[color] || STAT_SCHEMES.green
  const pct = total > 0 ? Math.round((value / total) * 100) : 0
  return (
    <div style={{
      background: 'var(--bg-elevated)',
      border: `1px solid ${scheme.border}`,
      borderRadius: 16,
      padding: '18px 20px',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: 14,
      transition: 'all 0.2s',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
        <div style={{
          width: 38, height: 38, borderRadius: 10,
          background: scheme.icon,
          color: scheme.iconColor,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}>
          <Icon size={18} strokeWidth={1.8} />
        </div>
        <div style={{ minWidth: 0 }}>
          <p style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: 'var(--text-muted)',
          }}>{label}</p>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexShrink: 0 }}>
        <span style={{ fontSize: 24, fontWeight: 700, color: scheme.value, lineHeight: 1 }}>
          {value}
        </span>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
          {total > 0 ? `${pct}%` : '—'}
        </span>
      </div>
    </div>
  )
}

export default function SentimentSection({ positive = 0, neutral = 0, negative = 0 }) {
  const total = positive + neutral + negative

  const chartData = [
    { name: 'Positive', value: positive, color: 'green' },
    { name: 'Neutral',  value: neutral,  color: 'amber' },
    { name: 'Negative', value: negative, color: 'red'   },
  ]

  const size = 220
  const innerRadius = 72
  const outerRadius = 102

  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: '1px solid var(--border-default)',
      borderRadius: 20,
      padding: '28px 28px 28px',
      display: 'flex',
      flexDirection: 'column',
      gap: 24,
    }}>
      {/* Title */}
      <div>
        <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
          Customer Sentiment
        </p>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
          How customers reacted during AI conversations
        </p>
      </div>

      {/* 2-col layout: Chart + Mini stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8" style={{ alignItems: 'center' }}>
        {/* LEFT: Donut chart */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          {total === 0 ? (
            <div style={{
              width: size, height: size,
              borderRadius: '50%',
              border: '4px solid var(--border-default)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexDirection: 'column',
            }}>
              <span style={{ fontSize: 32, fontWeight: 700, color: 'var(--text-muted)' }}>—</span>
              <span style={{ fontSize: 9, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginTop: 6 }}>
                No data yet
              </span>
            </div>
          ) : (
            <div style={{ position: 'relative', width: size, height: size }}>
              <PieChart width={size} height={size}>
                <Pie
                  data={chartData}
                  cx={size / 2}
                  cy={size / 2}
                  innerRadius={innerRadius}
                  outerRadius={outerRadius}
                  paddingAngle={2}
                  dataKey="value"
                  strokeWidth={0}
                >
                  {chartData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={CHART_COLORS[entry.color] || CHART_COLORS.muted}
                    />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
              {/* Center overlay */}
              <div style={{
                position: 'absolute', inset: 0,
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center',
                pointerEvents: 'none',
              }}>
                <span style={{ fontSize: 34, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1 }}>
                  {total}
                </span>
                <span style={{ fontSize: 9, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginTop: 6 }}>
                  Classified
                </span>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Mini stat boxes */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <MiniStat label="Positive" value={positive} total={total} color="green" icon={Smile} />
          <MiniStat label="Neutral"  value={neutral}  total={total} color="amber" icon={Meh}   />
          <MiniStat label="Negative" value={negative} total={total} color="red"   icon={Frown} />
        </div>
      </div>
    </div>
  )
}
