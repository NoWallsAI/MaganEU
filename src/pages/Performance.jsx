import { useEffect, useState, useCallback } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Phone, PhoneCall, Star, TrendingUp, Clock, Percent, Users,
  Calendar, DollarSign, ArrowUpRight, Activity, RefreshCw,
} from 'lucide-react'
import { isPreviewMode, supabase } from '../lib/supabase'
import { t } from '../lib/tableName'
import SentimentSection from '../components/ui/SentimentSection'

const RANGE_OPTIONS = [
  { label: 'Today', value: 'today' },
  { label: '7 days', value: '7d' },
  { label: '30 days', value: '30d' },
  { label: 'All time', value: 'all' },
]

function getRangeFilter(range, customFrom, customTo) {
  if (customFrom) return { from: customFrom, to: customTo || null }
  const now = new Date()
  if (range === 'today') return { from: new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString(), to: null }
  if (range === '7d') return { from: new Date(Date.now() - 7 * 86400000).toISOString(), to: null }
  if (range === '30d') return { from: new Date(Date.now() - 30 * 86400000).toISOString(), to: null }
  return { from: null, to: null }
}
const fmt = (n, suffix = '') => n === null || n === undefined ? '—' : `${n}${suffix}`
const money = n => n === null || n === undefined || Number.isNaN(n) ? '—' : `$${n.toFixed(2)}`
const TWILIO_RATE = parseFloat(import.meta.env.VITE_TWILIO_RATE || '0.112')
const COST_MARKUP = parseFloat(import.meta.env.VITE_COST_MARKUP || '1.2')
const PREVIEW_STATS = {
  total: 128, answered: 82, notAnswered: 46, hiIntent: 18, active: 24, nonCounted: 40,
  totalConv: 42, ansRate: 64, convRate: 51, avgDur: 92, completed: 45,
  voicemail: 12, noAnswer: 46, busy: 25, positive: 31, neutral: 12, negative: 5,
  avgIntent: 6.8, costRetell: 18.42, costTwilio: 9.63, costTotal: 33.66, answeredMinutes: 71,
}

function costParts(d) {
  const retellRaw = (d?.retell_cost_usd || 0) / 100
  const twilioRaw = (d?.answered_minutes || 0) * TWILIO_RATE
  return {
    retell: retellRaw * COST_MARKUP,
    twilio: twilioRaw * COST_MARKUP,
    total: Math.round((retellRaw + twilioRaw) * COST_MARKUP * 100) / 100,
    answeredMinutes: d?.answered_minutes || 0,
  }
}

function MetricCard({ label, value, icon: Icon, tone, delay, detail }) {
  return (
    <motion.article
      className="dash-glass-card dash-metric"
      initial={{ opacity: 0, y: 18, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4, transition: { duration: 0.24 } }}
    >
      <div className="dash-metric-label">
        <span className={`dash-icon dash-icon-${tone}`}><Icon size={18} strokeWidth={2} /></span>
        <span>{label}</span>
      </div>
      <div className="dash-metric-value-row">
        <strong>{value}</strong>
        {detail && <span className="dash-metric-detail"><ArrowUpRight size={13} />{detail}</span>}
      </div>
    </motion.article>
  )
}

export default function Performance() {
  const [range, setRange] = useState('30d')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const reduceMotion = useReducedMotion()

  const fetchData = useCallback(async () => {
    setLoading(true)
    if (isPreviewMode) {
      setStats(PREVIEW_STATS)
      setLoading(false)
      return
    }
    const { from, to } = getRangeFilter(range, customFrom, customTo)
    const { data, error } = await supabase.rpc(t('performance_stats'), { p_from: from, p_to: to })
    const d = (!error && data) ? data : {}
    const total = d.total || 0
    const answered = d.answered || 0
    const hiIntent = d.hi_intent || 0
    const active = d.active || 0
    const nonCounted = d.non_counted || 0
    const totalConv = hiIntent + active
    const costs = costParts(d)
    setStats({
      total, answered, notAnswered: total - answered, hiIntent, active, nonCounted, totalConv,
      ansRate: total > 0 ? Math.round(answered / total * 100) : 0,
      convRate: answered > 0 ? Math.round(totalConv / answered * 100) : 0,
      avgDur: d.avg_duration || 0, completed: d.completed || 0, voicemail: d.voicemail || 0,
      noAnswer: d.no_answer || 0, busy: d.busy || 0, positive: d.positive || 0,
      neutral: d.neutral || 0, negative: d.negative || 0, avgIntent: d.avg_intent ?? null,
      costRetell: costs.retell, costTwilio: costs.twilio, costTotal: costs.total,
      answeredMinutes: costs.answeredMinutes,
    })
    setLoading(false)
  }, [range, customFrom, customTo])

  useEffect(() => { fetchData() }, [fetchData])

  const bars = [
    { label: 'Completed', value: stats?.completed || 0, tone: 'cyan' },
    { label: 'Voicemail', value: stats?.voicemail || 0, tone: 'cyan' },
    { label: 'No answer', value: stats?.noAnswer || 0, tone: 'cyan' },
    { label: 'Busy', value: stats?.busy || 0, tone: 'cyan' },
    { label: 'Answered', value: stats?.answered || 0, tone: 'cyan' },
    { label: 'Interested', value: stats?.totalConv || 0, tone: 'cyan' },
    { label: 'High intent', value: stats?.hiIntent || 0, tone: 'cyan' },
    { label: 'Total calls', value: stats?.total || 0, tone: 'blue' },
  ]
  const maxBar = Math.max(...bars.map(item => item.value), 1)
  const totalSentiment = (stats?.positive || 0) + (stats?.neutral || 0) + (stats?.negative || 0)

  return (
    <div className="dashboard-page">
      <motion.div className="dashboard-topbar" initial={reduceMotion ? false : { opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: 'easeOut' }}>
        <div>
          <span className={`dashboard-eyebrow ${isPreviewMode ? 'dashboard-preview-badge' : ''}`}><Activity size={13} /> {isPreviewMode ? 'LOCAL PREVIEW · SAMPLE DATA' : 'LIVE PERFORMANCE'}</span>
          <h1>Performance Overview</h1>
          <p>Campaign metrics and delivery analytics</p>
        </div>
        <div className="dashboard-controls">
          <div className="dashboard-date-range">
            <Calendar size={16} />
            <input aria-label="Start date" type="date" value={customFrom} onChange={e => { setCustomFrom(e.target.value); setRange('') }} />
            <span>—</span>
            <input aria-label="End date" type="date" value={customTo} onChange={e => { setCustomTo(e.target.value); setRange('') }} />
          </div>
          <div className="dashboard-range-switch" role="group" aria-label="Date range">
            {RANGE_OPTIONS.map(option => (
              <button key={option.value} className={range === option.value && !customFrom ? 'is-selected' : ''} onClick={() => { setRange(option.value); setCustomFrom(''); setCustomTo('') }}>
                {range === option.value && !customFrom && <motion.span layoutId="date-range-highlight" className="date-range-highlight" transition={{ type: 'spring', stiffness: 480, damping: 38 }} />}
                <span className="date-range-label">{option.label}</span>
              </button>
            ))}
          </div>
          <button className="dashboard-refresh" aria-label="Refresh dashboard" onClick={fetchData} disabled={loading}><RefreshCw size={15} className={loading ? 'is-spinning' : ''} /></button>
        </div>
      </motion.div>

      <div className="dashboard-metrics">
        <MetricCard label="Total Attempts" value={fmt(stats?.total)} icon={Phone} tone="blue" delay={0.06} detail="All calls" />
        <MetricCard label="Live Connects" value={fmt(stats?.answered)} icon={PhoneCall} tone="violet" delay={0.13} detail={fmt(stats?.ansRate, '%')} />
        <MetricCard label="Interested Opportunities" value={fmt(stats?.totalConv)} icon={Star} tone="orange" delay={0.2} detail={fmt(stats?.convRate, '%')} />
      </div>

      <div className="dashboard-visual-grid">
        <motion.section className="dash-glass-card dash-chart-card" initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}>
          <div className="dash-panel-heading"><div><h2>Call outcomes</h2><p>Activity breakdown for the selected period</p></div><span className="dash-period-pill"><TrendingUp size={13} />{RANGE_OPTIONS.find(item => item.value === range)?.label || 'Custom range'}</span></div>
          {loading ? <div className="dash-chart-loading" /> : <div className="dash-bars" role="list" aria-label="Call outcomes bar chart">
            {bars.map((bar, index) => <motion.div className="dash-bar-column" key={bar.label} role="listitem" tabIndex={0} aria-label={`${bar.label}: ${bar.value}`} whileHover={{ y: -4, scale: 1.025 }} whileFocus={{ y: -4, scale: 1.025 }} transition={{ duration: 0.2 }}>
              <span className="dash-bar-tooltip">{bar.label}: {bar.value}</span>
              <div className="dash-bar-track"><motion.div className={`dash-bar-fill ${bar.tone}`} initial={{ height: 0 }} animate={{ height: `${Math.max(bar.value ? bar.value / maxBar * 100 : 0, bar.value ? 4 : 0)}%` }} transition={{ duration: 0.85, delay: 0.28 + index * 0.055, ease: [0.22, 1, 0.36, 1] }} /></div>
              <span className="dash-bar-count">{bar.value}</span><span className="dash-bar-label">{bar.label}</span>
            </motion.div>)}
          </div>}
        </motion.section>

        <motion.section className="dash-glass-card dash-ring-card" initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}>
          <div className="dash-panel-heading"><div><h2>Answer rate</h2><p>Answered vs. total calls</p></div></div>
          <div className="dash-ring-wrap">
            <svg className="dash-ring" viewBox="0 0 180 180" role="img" aria-label={`${stats?.ansRate || 0}% answer rate`}>
              <defs><linearGradient id="answerGradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#0879ff" /><stop offset="100%" stopColor="#0de0ee" /></linearGradient></defs>
              <circle className="dash-ring-track" cx="90" cy="90" r="70" />
              <motion.circle className="dash-ring-progress" cx="90" cy="90" r="70" pathLength="100" initial={{ strokeDasharray: '0 100' }} animate={{ strokeDasharray: `${stats?.ansRate || 0} 100` }} transition={{ duration: 1.2, delay: 0.42, ease: [0.22, 1, 0.36, 1] }} />
            </svg>
            <div className="dash-ring-center"><strong>{loading ? '—' : `${stats?.ansRate || 0}%`}</strong><span>of {fmt(stats?.total, ' calls')}</span></div>
          </div>
          <div className="dash-ring-legend"><span><i className="answered-dot" />Answered <b>{stats?.answered || 0}</b></span><span><i className="missed-dot" />Not answered <b>{stats?.notAnswered || 0}</b></span></div>
        </motion.section>
      </div>

      <div className="dashboard-lower-grid">
        <motion.section className="dash-glass-card dash-detail-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.38 }}>
          <div className="dash-panel-heading"><div><h2>Performance details</h2><p>Conversion, intent and call costs</p></div></div>
          <div className="dash-detail-grid">
            {[
              [TrendingUp, 'High-Intent', fmt(stats?.hiIntent)], [Users, 'Active-Interest', fmt(stats?.active)],
              [Activity, 'Non-Counted', fmt(stats?.nonCounted)],
              [Percent, 'Conversion rate', fmt(stats?.convRate, '%')], [Clock, 'Avg call duration', stats?.avgDur != null ? `${stats.avgDur}s` : '—'],
              [TrendingUp, 'Avg intent score', stats?.avgIntent != null ? `${stats.avgIntent} / 10` : '—'],
              [DollarSign, 'Total cost (USD)', money(stats?.costTotal)],
            ].map(([Icon, label, value]) => <div className="dash-detail-item" key={label}><span className="dash-detail-icon"><Icon size={15} /></span><span>{label}</span><strong>{value}</strong></div>)}
          </div>
          <div className="dash-cost-line"><span>Retell AI {money(stats?.costRetell)}</span><span>Twilio {money(stats?.costTwilio)}</span><span>{fmt(stats?.answeredMinutes)} min answered</span></div>
        </motion.section>
        <motion.section className="dash-glass-card dash-sentiment-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.44 }}>
          <div className="dash-panel-heading"><div><h2>Customer sentiment</h2><p>Conversation reactions</p></div></div>
          <div className="dash-sentiment-content"><div className="dash-sentiment-score">{totalSentiment}<small>classified</small></div><div className="dash-sentiment-bars">
            {[["Positive", stats?.positive || 0, '#27dfb2'], ["Neutral", stats?.neutral || 0, '#ffb84d'], ["Negative", stats?.negative || 0, '#ff6f82']].map(([label, value, color]) => <div key={label}><span>{label}</span><b>{value}</b><i role="progressbar" tabIndex={0} aria-label={`${label} sentiment`} aria-valuenow={value} aria-valuemax={totalSentiment} title={`${label}: ${value} of ${totalSentiment}`}><em style={{ width: `${totalSentiment ? value / totalSentiment * 100 : 0}%`, background: color }} /></i></div>)}
          </div></div>
        </motion.section>
      </div>
    </div>
  )
}
