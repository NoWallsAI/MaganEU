import { PieChart, Pie, Cell, Tooltip } from 'recharts'

const DEFAULT_COLORS = {
  green: 'var(--chart-green)',
  red:   'var(--chart-red)',
  blue:  'var(--chart-blue)',
  amber: 'var(--chart-amber)',
  muted: 'var(--chart-muted)',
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

export default function DonutChart({
  data,
  centerLabel,
  centerValue,
  title,
  subtitle,
  size = 180,
  innerRadius = 58,
  outerRadius = 82,
}) {
  const total = data.reduce((s, d) => s + (d.value || 0), 0)

  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: '1px solid var(--border-default)',
      borderRadius: 20,
      padding: '28px 24px 24px',
      display: 'flex',
      flexDirection: 'column',
      gap: 20,
      transition: 'border-color 0.2s',
    }}>
      {/* Title */}
      {title && (
        <div>
          <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>{title}</p>
          {subtitle && <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{subtitle}</p>}
        </div>
      )}

      {/* Chart */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        {total === 0 ? (
          <div style={{
            width: size, height: size,
            borderRadius: '50%',
            border: '4px solid var(--border-default)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexDirection: 'column',
          }}>
            <span style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-muted)' }}>—</span>
            {centerLabel && <span style={{ fontSize: 9, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginTop: 4 }}>{centerLabel}</span>}
          </div>
        ) : (
          <div style={{ position: 'relative', width: size, height: size }}>
            <PieChart width={size} height={size}>
              <Pie
                data={data}
                cx={size / 2}
                cy={size / 2}
                innerRadius={innerRadius}
                outerRadius={outerRadius}
                paddingAngle={2}
                dataKey="value"
                strokeWidth={0}
              >
                {data.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={DEFAULT_COLORS[entry.color] || entry.color || DEFAULT_COLORS.muted}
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
              <span style={{ fontSize: 30, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1 }}>
                {centerValue ?? total}
              </span>
              {centerLabel && (
                <span style={{ fontSize: 9, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginTop: 5 }}>
                  {centerLabel}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {data.map((item, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <span style={{
                width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                backgroundColor: DEFAULT_COLORS[item.color] || item.color || DEFAULT_COLORS.muted,
              }} />
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {item.name}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{item.value}</span>
              {total > 0 && (
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  ({Math.round(item.value / total * 100)}%)
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
