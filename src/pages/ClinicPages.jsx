import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Activity, ArrowDownRight, ArrowLeft, ArrowUpRight, CalendarDays,
  Check, ChevronRight, CircleAlert, Clock3, FileText, Plus,
  Search, ShieldCheck, Users, Video, X,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './ClinicPages.css'

const panel = 'clinic-card'

function useRows(loader, deps = []) {
  const [state, setState] = useState({ data: [], loading: true, failed: false })
  useEffect(() => {
    let active = true
    setState(current => ({ ...current, loading: true, failed: false }))
    loader().then(({ data, error }) => {
      if (!active) return
      setState({ data: data || [], loading: false, failed: Boolean(error) })
    }).catch(() => {
      if (active) setState({ data: [], loading: false, failed: true })
    })
    return () => { active = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}

function useOne(loader, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, failed: false })
  useEffect(() => {
    let active = true
    setState({ data: null, loading: true, failed: false })
    loader().then(({ data, error }) => {
      if (!active) return
      setState({ data: data || null, loading: false, failed: Boolean(error) })
    }).catch(() => {
      if (active) setState({ data: null, loading: false, failed: true })
    })
    return () => { active = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}

function PageTitle({ eyebrow = 'MAGANEU', title, detail, action }) {
  return <div className="clinic-page-title">
    <div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{detail && <p>{detail}</p>}</div>
    {action}
  </div>
}

function Loading({ label = 'Loading records' }) {
  return <div className="clinic-empty"><span className="loading-dot" />{label}…</div>
}

function Empty({ title, detail }) {
  return <div className="clinic-empty"><span className="empty-icon"><FileText size={17} /></span><strong>{title}</strong><span>{detail}</span></div>
}

function ErrorBox() {
  return <div className="clinic-error"><CircleAlert size={16} /> We couldn’t load this information. Check access and try again.</div>
}

function Pill({ children, tone = 'neutral' }) {
  return <span className={`clinic-pill tone-${tone}`}>{children}</span>
}

function FullName({ first, last }) {
  return [first, last].filter(Boolean).join(' ') || 'Unnamed contact'
}

function fmtDate(value, options = { dateStyle: 'medium', timeStyle: 'short' }) {
  if (!value) return '—'
  try { return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'America/New_York' }).format(new Date(value)) }
  catch { return '—' }
}

const easternDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
})

function easternDateKey(value) {
  const parts = easternDateFormatter.formatToParts(new Date(value))
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

function easternStartDaysAgo(daysAgo = 0) {
  const todayParts = Object.fromEntries(easternDateFormatter.formatToParts(new Date()).map(part => [part.type, part.value]))
  const targetDay = new Date(Date.UTC(Number(todayParts.year), Number(todayParts.month) - 1, Number(todayParts.day) - daysAgo))
  const year = targetDay.getUTCFullYear()
  const month = targetDay.getUTCMonth() + 1
  const day = targetDay.getUTCDate()
  const probe = Date.UTC(year, month - 1, day, 12)
  const localParts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(probe)).map(part => [part.type, part.value]))
  const localAsUtc = Date.UTC(Number(localParts.year), Number(localParts.month) - 1, Number(localParts.day), Number(localParts.hour), Number(localParts.minute), Number(localParts.second))
  return new Date(Date.UTC(year, month - 1, day) - (localAsUtc - probe))
}

function Metric({ icon: Icon, label, value, change, tone = 'blue', trend = [] }) {
  const hasTrend = trend.some(point => point > 0)
  const maxTrend = Math.max(...trend, 0)
  const points = hasTrend ? trend.map(point => Math.round(point / maxTrend * 86)) : Array(7).fill(0)
  return <article className={`clinic-metric metric-${tone}`}>
    <div className="metric-top"><span className="metric-icon"><Icon size={17} /></span><span className="metric-label">{label}</span></div>
    <strong>{value}</strong>
    <div className={`metric-trend${hasTrend ? '' : ' is-empty'}`} aria-label={hasTrend ? 'Cumulative activity over the last seven days' : 'Trend will appear as records arrive'} title={hasTrend ? '7-day activity trend' : 'Trend will appear as records arrive'}>
      {points.map((point, index) => <i key={index} style={{ height: `${point}%` }} />)}
    </div>
    <small>{value === '—' ? 'No records yet' : change}</small>
  </article>
}

export function DashboardPage() {
  const [counts, setCounts] = useState({ contacts: '—', appointments: '—', tickets: '—', callsToday: '—', callsWeek: '—', chatsWeek: '—' })
  const [trends, setTrends] = useState({ contacts: [], appointments: [], tickets: [], calls: [], chats: [] })
  const [callAnalytics, setCallAnalytics] = useState({ daily: Array(7).fill(0), statuses: { completed: 0, started: 0, failed: 0 }, total: 0 })
  const [failed, setFailed] = useState(false)
  const recent = useRows(() => supabase.from('interaction_events')
    .select('id,event_type,channel,occurred_at,contacts(first_name,last_name)')
    .order('occurred_at', { ascending: false }).limit(8))

  useEffect(() => {
    let active = true
    async function loadCounts() {
      const now = new Date().toISOString()
      const rangeStart = easternStartDaysAgo(6)
      const todayStart = easternStartDaysAgo(0)
      const trendStart = rangeStart.toISOString()
      const results = await Promise.all([
        supabase.from('contacts').select('id', { count: 'exact', head: true }).is('archived_at', null),
        supabase.from('appointments').select('id', { count: 'exact', head: true }).gte('starts_at', now).in('status', ['scheduled', 'confirmed']),
        supabase.from('tickets').select('id', { count: 'exact', head: true }).in('status', ['open', 'in_progress', 'waiting']),
        supabase.from('conversations').select('id', { count: 'exact', head: true }).eq('channel', 'call').gte('started_at', todayStart.toISOString()),
        supabase.from('conversations').select('id', { count: 'exact', head: true }).eq('channel', 'call').gte('started_at', trendStart),
        supabase.from('conversations').select('id', { count: 'exact', head: true }).eq('channel', 'chat').gte('started_at', trendStart),
        supabase.from('contacts').select('created_at').gte('created_at', trendStart).is('archived_at', null),
        supabase.from('appointments').select('created_at').gte('created_at', trendStart),
        supabase.from('tickets').select('created_at').gte('created_at', trendStart),
        supabase.from('conversations').select('started_at').eq('channel', 'call').gte('started_at', trendStart),
        supabase.from('conversations').select('started_at').eq('channel', 'chat').gte('started_at', trendStart),
        supabase.from('conversations').select('status,started_at').eq('channel', 'call').gte('started_at', trendStart),
      ])
      if (!active) return
      if (results.some(result => result.error)) setFailed(true)
      const toCumulative = (rows, field) => {
        const daily = Array(7).fill(0)
        const keys = Array.from({ length: 7 }, (_, index) => easternDateKey(easternStartDaysAgo(6 - index)))
        const keyIndexes = new Map(keys.map((key, index) => [key, index]))
        for (const row of rows || []) {
          const day = keyIndexes.get(easternDateKey(row[field]))
          if (day !== undefined) daily[day] += 1
        }
        return daily.map((_, index) => daily.slice(0, index + 1).reduce((sum, count) => sum + count, 0))
      }
      const callRows = results[11].data || []
      const dailyCalls = Array(7).fill(0)
      const dayKeys = Array.from({ length: 7 }, (_, index) => easternDateKey(easternStartDaysAgo(6 - index)))
      const dayIndexes = new Map(dayKeys.map((key, index) => [key, index]))
      const statusCounts = { completed: 0, started: 0, failed: 0 }
      for (const call of callRows) {
        const index = dayIndexes.get(easternDateKey(call.started_at))
        if (index !== undefined) dailyCalls[index] += 1
        if (Object.hasOwn(statusCounts, call.status)) statusCounts[call.status] += 1
      }
      setCallAnalytics({ daily: dailyCalls, statuses: statusCounts, total: callRows.length })
      setCounts({
        contacts: results[0].count == null ? '—' : String(results[0].count),
        appointments: results[1].count == null ? '—' : String(results[1].count),
        tickets: results[2].count == null ? '—' : String(results[2].count),
        callsToday: results[3].count == null ? '—' : String(results[3].count),
        callsWeek: results[4].count == null ? '—' : String(results[4].count),
        chatsWeek: results[5].count == null ? '—' : String(results[5].count),
      })
      setTrends({
        contacts: toCumulative(results[6].data, 'created_at'),
        appointments: toCumulative(results[7].data, 'created_at'),
        tickets: toCumulative(results[8].data, 'created_at'),
        calls: toCumulative(results[9].data, 'started_at'),
        chats: toCumulative(results[10].data, 'started_at'),
      })
    }
    loadCounts()
    const timer = window.setInterval(loadCounts, 30000)
    return () => { active = false; window.clearInterval(timer) }
  }, [])

  const completed = callAnalytics.statuses.completed
  const completionShare = callAnalytics.total ? 100 * completed / callAnalytics.total : 0
  const completion = callAnalytics.total ? Math.round(completionShare) : null
  const peakCalls = Math.max(1, ...callAnalytics.daily)

  return <section className="clinic-page">
    <PageTitle eyebrow="OVERVIEW · EASTERN TIME" title="Good morning" detail="Your front office at a glance." action={<Pill tone="green"><ShieldCheck size={13} /> Staff workspace</Pill>} />
    {failed && <ErrorBox />}
    <div className="clinic-metrics">
      <Metric icon={Users} label="Active contacts" value={counts.contacts} change="In your clinic directory" tone="blue" trend={trends.contacts} />
      <Metric icon={CalendarDays} label="Upcoming visits" value={counts.appointments} change="Scheduled or confirmed" tone="violet" trend={trends.appointments} />
      <Metric icon={FileText} label="Open tickets" value={counts.tickets} change="Need staff follow-up" tone="amber" trend={trends.tickets} />
      <Metric icon={Activity} label="Calls today" value={counts.callsToday} change="Eastern Time" tone="green" trend={trends.calls} />
      <Metric icon={Activity} label="Calls" value={counts.callsWeek} change="Last 7 days" tone="blue" trend={trends.calls} />
      <Metric icon={Activity} label="Chats" value={counts.chatsWeek} change="Last 7 days" tone="violet" trend={trends.chats} />
    </div>
    <div className="clinic-analytics-grid">
      <article className="clinic-card clinic-analytics-card">
        <div className="clinic-card-heading"><div><h2>Call activity</h2><p>Calls started over the last seven days</p></div><span className="analytics-total">{callAnalytics.total} calls</span></div>
        <div className="call-volume-chart" aria-label="Daily calls" role="list">
          {callAnalytics.daily.map((value, index) => {
            const day = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(easternStartDaysAgo(6 - index))
            return <div className="call-volume-column" role="listitem" key={day} aria-label={`${day}: ${value} calls`}>
              <div className="call-volume-track" aria-hidden="true"><span style={{ height: `${100 * value / peakCalls}%`, animationDelay: `${index * 55}ms` }} /></div>
              <strong>{value}</strong><small>{index === 6 ? 'Today' : day}</small>
            </div>
          })}
        </div>
      </article>
      <article className="clinic-card clinic-analytics-card completion-panel">
        <div className="clinic-card-heading"><div><h2>Call completion</h2><p>Completed calls over the last seven days</p></div></div>
        <div className="call-completion-ring" role="img" aria-label={completion === null ? 'No calls recorded' : `${completion}% completed`}>
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <defs><linearGradient id="clinic-completion-color" x2="1" y2="1"><stop stopColor="#187fff" /><stop offset="1" stopColor="#13d6de" /></linearGradient></defs>
            <circle className="ring-track" cx="60" cy="60" r="51" />
            <circle className="ring-value" cx="60" cy="60" r="51" pathLength="100" style={{ strokeDashoffset: 100 - completionShare, opacity: completed ? 1 : 0 }} />
          </svg>
          <div><strong>{completion === null ? '—' : `${completion}%`}</strong><small>of {callAnalytics.total} calls</small></div>
        </div>
        <div className="completion-legend"><span>Completed <b>{completed}</b></span><span>Other <b>{callAnalytics.total - completed}</b></span></div>
      </article>
      <article className="clinic-card clinic-status-panel">
        <div className="clinic-card-heading"><div><h2>Call status</h2><p>Last seven days</p></div></div>
        <div className="call-status-list">
          {[
            { key: 'completed', label: 'Completed', tone: 'green' },
            { key: 'started', label: 'In progress', tone: 'blue' },
            { key: 'failed', label: 'Failed', tone: 'red' },
          ].map((item, index) => {
            const value = callAnalytics.statuses[item.key]
            const percent = callAnalytics.total ? Math.round(value / callAnalytics.total * 100) : 0
            return <div className={`call-status-row status-${item.tone}`} key={item.key}>
              <div className="call-status-label"><span>{item.label}</span><strong>{value}</strong></div>
              <div className="call-status-track" role="progressbar" aria-label={`${item.label} calls`} aria-valuemin={0} aria-valuemax={callAnalytics.total || 1} aria-valuenow={value} aria-valuetext={`${value} calls, ${percent}%`}>
                <span style={{ '--status-progress': `${percent}%`, animationDelay: `${index * 90}ms` }} />
              </div>
            </div>
          })}
        </div>

      </article>
    </div>
    <div className="clinic-grid-two">
      <article className={panel}>
        <div className="clinic-card-heading"><div><h2>Recent activity</h2><p>Latest events recorded for contacts</p></div><Link to="/contacts" className="text-link">View contacts <ChevronRight size={14} /></Link></div>
        {recent.loading ? <Loading /> : recent.failed ? <ErrorBox /> : recent.data.length === 0 ? <Empty title="No activity yet" detail="New calls, visits, and staff actions will appear here." /> :
          <div className="activity-list">{recent.data.map(item => <div className="activity-item" key={item.id}>
            <span className="activity-marker"><Activity size={14} /></span>
            <div className="activity-copy"><strong>{item.event_type.replaceAll('_', ' ')}</strong><span>{item.contacts ? <FullName first={item.contacts.first_name} last={item.contacts.last_name} /> : 'Contact activity'} · {item.channel}</span></div>
            <time>{fmtDate(item.occurred_at)}</time>
          </div>)}</div>}
      </article>
      <article className={panel}>
        <div className="clinic-card-heading"><div><h2>Next visits</h2><p>Appointments synced from the clinic calendar</p></div><Link to="/appointments" className="text-link">Open calendar <ChevronRight size={14} /></Link></div>
        <UpcomingVisits compact />
      </article>
    </div>
  </section>
}

export function ContactsPage() {
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const rows = useRows(() => supabase.from('contacts')
    .select('id,first_name,last_name,phone_e164,email,preferred_language,last_visit_at,sms_consent_status,updated_at')
    .is('archived_at', null).order('updated_at', { ascending: false }).limit(250))
  const filtered = rows.data.filter(row => {
    const needle = search.toLowerCase().trim()
    return !needle || [row.first_name, row.last_name, row.phone_e164, row.email].some(value => value?.toLowerCase().includes(needle))
  })

  async function createContact(event) {
    event.preventDefault()
    setBusy(true)
    const form = new FormData(event.currentTarget)
    const phone = String(form.get('phone_e164') || '').trim()
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
      toast.error('Enter a valid E.164 phone number.')
      setBusy(false)
      return
    }
    const { error } = await supabase.from('contacts').insert({
      first_name: String(form.get('first_name')).trim(),
      last_name: String(form.get('last_name')).trim(),
      phone_e164: phone,
      email: String(form.get('email') || '').trim() || null,
      preferred_language: form.get('preferred_language') || 'en',
    })
    setBusy(false)
    if (error) { toast.error('Contact could not be saved.'); return }
    toast.success('Contact added.')
    setShowForm(false)
    rows.data
    window.location.reload()
  }

  return <section className="clinic-page">
    <PageTitle title="Contacts" detail="Patient profiles and front office history." action={<button className="primary-button" onClick={() => setShowForm(true)}><Plus size={16} /> Add contact</button>} />
    <div className={panel}>
      <div className="table-toolbar"><div className="search-field"><Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, phone, or email" /></div><span className="quiet-count">{filtered.length} contacts</span></div>
      {rows.loading ? <Loading /> : rows.failed ? <ErrorBox /> : filtered.length === 0 ? <Empty title="No contacts found" detail="Try another search or add a contact." /> :
        <div className="table-scroll"><table className="clinic-table"><thead><tr><th>Contact</th><th>Phone</th><th>Language</th><th>Last visit</th><th>SMS</th><th /></tr></thead><tbody>
          {filtered.map(row => <tr key={row.id}><td><Link className="person-link" to={`/contacts/${row.id}`}><span className="avatar">{row.first_name?.slice(0,1)}{row.last_name?.slice(0,1)}</span><span><strong><FullName first={row.first_name} last={row.last_name} /></strong><small>{row.email || 'No email on file'}</small></span></Link></td><td>{row.phone_e164}</td><td><Pill>{(row.preferred_language || 'en').toUpperCase()}</Pill></td><td>{fmtDate(row.last_visit_at, { dateStyle: 'medium' })}</td><td><Pill tone={row.sms_consent_status === 'opted_in' ? 'green' : row.sms_consent_status === 'opted_out' ? 'red' : 'neutral'}>{row.sms_consent_status?.replace('_', ' ') || 'unknown'}</Pill></td><td><Link to={`/contacts/${row.id}`} className="icon-link" aria-label="Open contact"><ChevronRight size={16} /></Link></td></tr>)}
        </tbody></table></div>}
    </div>
    {showForm && <div className="modal-scrim" onClick={() => setShowForm(false)}><form className="clinic-modal" onSubmit={createContact} onClick={event => event.stopPropagation()}>
      <div className="modal-header"><div><span className="eyebrow">NEW RECORD</span><h2>Add contact</h2></div><button type="button" className="icon-link" onClick={() => setShowForm(false)}><X size={18} /></button></div>
      <div className="form-grid"><label>First name<input name="first_name" required autoComplete="given-name" /></label><label>Last name<input name="last_name" required autoComplete="family-name" /></label><label>Phone (E.164)<input name="phone_e164" placeholder="+13015550123" required /></label><label>Email<input name="email" type="email" autoComplete="email" /></label><label>Preferred language<select name="preferred_language"><option value="en">English</option><option value="es">Spanish</option><option value="hu">Hungarian</option></select></label></div>
      <p className="form-note"><ShieldCheck size={14} /> Only enter contact details collected for clinic operations.</p>
      <div className="modal-actions"><button className="secondary-button" type="button" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save contact'}</button></div>
    </form></div>}
  </section>
}

export function ContactDetailPage() {
  const { contactId } = useParams()
  const contact = useOne(() => supabase.from('contacts')
    .select('id,first_name,last_name,phone_e164,email,date_of_birth,preferred_language,last_visit_at,sms_consent_status,created_at')
    .eq('id', contactId).maybeSingle(), [contactId])
  const appointments = useRows(() => supabase.from('appointments')
    .select('id,starts_at,ends_at,status,appointment_type,timezone').eq('contact_id', contactId).order('starts_at', { ascending: false }).limit(10), [contactId])
  const events = useRows(() => supabase.from('interaction_events')
    .select('id,event_type,channel,occurred_at').eq('contact_id', contactId).order('occurred_at', { ascending: false }).limit(20), [contactId])
  const tickets = useRows(() => supabase.from('tickets')
    .select('id,category,priority,status,created_at').eq('contact_id', contactId).order('created_at', { ascending: false }).limit(10), [contactId])

  if (contact.loading) return <section className="clinic-page"><Loading /></section>
  if (contact.failed || !contact.data) return <section className="clinic-page"><Link to="/contacts" className="back-link"><ArrowLeft size={15} /> Contacts</Link><ErrorBox /></section>
  const p = contact.data
  return <section className="clinic-page">
    <Link to="/contacts" className="back-link"><ArrowLeft size={15} /> Contacts</Link>
    <PageTitle eyebrow="CONTACT PROFILE" title={<FullName first={p.first_name} last={p.last_name} />} detail={p.email || 'Patient contact record'} action={<Pill tone="blue">{(p.preferred_language || 'en').toUpperCase()} preferred</Pill>} />
    <div className="clinic-profile-grid">
      <article className={panel}><div className="clinic-card-heading"><div><h2>Profile</h2><p>Contact details and preferences</p></div></div><dl className="profile-facts">
        <div><dt>Phone</dt><dd>{p.phone_e164}</dd></div><div><dt>Email</dt><dd>{p.email || '—'}</dd></div><div><dt>Date of birth</dt><dd>{p.date_of_birth || '—'}</dd></div><div><dt>SMS preference</dt><dd><Pill tone={p.sms_consent_status === 'opted_in' ? 'green' : 'neutral'}>{p.sms_consent_status?.replace('_', ' ') || 'unknown'}</Pill></dd></div><div><dt>Last visit</dt><dd>{fmtDate(p.last_visit_at, { dateStyle: 'medium' })}</dd></div>
      </dl><p className="encrypted-note"><ShieldCheck size={14} /> Clinical notes and conversation text are encrypted and opened only through the secure transcript service.</p></article>
      <article className={panel}><div className="clinic-card-heading"><div><h2>Appointments</h2><p>Synced visit schedule</p></div><Link to="/appointments" className="text-link">View all <ChevronRight size={14} /></Link></div>{appointments.loading ? <Loading /> : appointments.failed ? <ErrorBox /> : appointments.data.length ? <div className="compact-list">{appointments.data.map(item => <div className="compact-row" key={item.id}><CalendarDays size={16} /><span><strong>{fmtDate(item.starts_at)}</strong><small>{item.appointment_type || 'Clinic visit'}</small></span><Pill tone={item.status === 'confirmed' ? 'green' : 'neutral'}>{item.status}</Pill></div>)}</div> : <Empty title="No appointments" detail="Calendar appointments will appear here." />}</article>
    </div>
    <div className="clinic-grid-two">
      <article className={panel}><div className="clinic-card-heading"><div><h2>Interaction history</h2><p>Most recent first</p></div></div>{events.loading ? <Loading /> : events.failed ? <ErrorBox /> : events.data.length ? <div className="activity-list">{events.data.map(item => <div className="activity-item" key={item.id}><span className="activity-marker"><Activity size={14} /></span><div className="activity-copy"><strong>{item.event_type.replaceAll('_', ' ')}</strong><span>{item.channel}</span></div><time>{fmtDate(item.occurred_at)}</time></div>)}</div> : <Empty title="No events" detail="Calls, messages, calendar updates, and staff actions will be recorded here." />}</article>
      <article className={panel}><div className="clinic-card-heading"><div><h2>Tickets</h2><p>Staff follow-up items</p></div><Link to="/tickets" className="text-link">Ticket queue <ChevronRight size={14} /></Link></div>{tickets.loading ? <Loading /> : tickets.failed ? <ErrorBox /> : tickets.data.length ? <div className="compact-list">{tickets.data.map(ticket => <Link to="/tickets" className="compact-row" key={ticket.id}><FileText size={15} /><span><strong>{ticket.category}</strong><small>{fmtDate(ticket.created_at)}</small></span><Pill tone={ticket.status === 'closed' ? 'green' : 'amber'}>{ticket.status}</Pill></Link>)}</div> : <Empty title="No tickets" detail="New requests will appear in this queue." />}</article>
    </div>
  </section>
}

function UpcomingVisits({ compact = false }) {
  const now = new Date().toISOString()
  const visits = useRows(() => supabase.from('appointments')
    .select('id,contact_id,starts_at,ends_at,status,appointment_type,contacts(first_name,last_name)')
    .gte('starts_at', now).in('status', ['scheduled', 'confirmed']).order('starts_at').limit(compact ? 5 : 100))
  if (visits.loading) return <Loading />
  if (visits.failed) return <ErrorBox />
  if (!visits.data.length) return <Empty title="No upcoming visits" detail="Your synced schedule is clear." />
  return <div className="compact-list">{visits.data.map(item => <div className="compact-row" key={item.id}><CalendarDays size={16} /><span><strong>{item.contacts ? <FullName first={item.contacts.first_name} last={item.contacts.last_name} /> : 'Contact'}</strong><small>{fmtDate(item.starts_at)} · {item.appointment_type || 'Clinic visit'}</small></span><Pill tone={item.status === 'confirmed' ? 'green' : 'neutral'}>{item.status}</Pill></div>)}</div>
}

export function AppointmentsPage({ outbound = false }) {
  const [appointments, setAppointments] = useState({ data: [], loading: true, failed: false })
  const [busyId, setBusyId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [contacts, setContacts] = useState([])
  const [integrationReady] = useState(import.meta.env.VITE_CALENDAR_ACTIONS_ENABLED === 'true')
  async function refresh() {
    const query = supabase.from('appointments').select('id,contact_id,starts_at,ends_at,status,appointment_type,timezone,google_event_id,contacts(first_name,last_name,phone_e164)')
      .order('starts_at', { ascending: outbound }).limit(100)
    if (outbound) query.gte('starts_at', new Date().toISOString()).in('status', ['scheduled','confirmed'])
    const { data, error } = await query
    setAppointments({ data: data || [], loading: false, failed: Boolean(error) })
  }
  useEffect(() => { refresh() }, [outbound])
  useEffect(() => { supabase.from('contacts').select('id,first_name,last_name').is('archived_at', null).order('last_name').limit(500).then(({data}) => setContacts(data || [])) }, [])

  async function calendarAction(action, payload, id) {
    if (!integrationReady) { toast.error('Calendar actions are not connected yet.'); return }
    setBusyId(id || 'new')
    const { error } = await supabase.functions.invoke('calendar-action', { body: { action, ...payload } })
    setBusyId(null)
    if (error) { toast.error('The calendar action could not be completed.'); return }
    toast.success(action === 'cancel' ? 'Visit cancelled.' : 'Calendar updated.')
    setShowForm(false)
    refresh()
  }

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const start = new Date(String(form.get('starts_at'))).toISOString()
    const end = new Date(String(form.get('ends_at'))).toISOString()
    await calendarAction('create', { contact_id: form.get('contact_id'), starts_at: start, ends_at: end, appointment_type: form.get('appointment_type') || 'Clinic visit' })
  }

  return <section className="clinic-page">
    <PageTitle title={outbound ? 'Outbound reminders' : 'Appointments'} detail={outbound ? 'Upcoming visits selected for appointment reminders.' : 'Clinic schedule synced with Google Calendar.'} action={<button className="primary-button" onClick={() => setShowForm(true)} disabled={!integrationReady}><Plus size={16} /> New appointment</button>} />
    {!integrationReady && <div className="clinic-notice"><CircleAlert size={16} /><span>Calendar actions are not connected. The screen is ready; add the protected calendar-action Edge Function and n8n calendar webhook before creating or changing appointments.</span></div>}
    {appointments.loading ? <Loading /> : appointments.failed ? <ErrorBox /> : appointments.data.length === 0 ? <div className={panel}><Empty title={outbound ? 'No reminder-ready visits' : 'No appointments yet'} detail="Appointments created in the synced clinic calendar will show here." /></div> : <div className={panel}><div className="table-scroll"><table className="clinic-table"><thead><tr><th>Contact</th><th>Date and time</th><th>Visit</th><th>Status</th><th>Calendar reference</th><th /></tr></thead><tbody>{appointments.data.map(row => <tr key={row.id}><td>{row.contacts ? <Link className="person-link" to={`/contacts/${row.contact_id}`}><strong><FullName first={row.contacts.first_name} last={row.contacts.last_name} /></strong></Link> : 'Contact'}</td><td>{fmtDate(row.starts_at)}</td><td>{row.appointment_type || 'Clinic visit'}</td><td><Pill tone={row.status === 'confirmed' ? 'green' : row.status === 'cancelled' ? 'red' : 'neutral'}>{row.status}</Pill></td><td className="mono-cell">{row.google_event_id || 'Pending sync'}</td><td><button className="text-button" disabled={!integrationReady || busyId === row.id || row.status === 'cancelled'} onClick={() => calendarAction('cancel', { appointment_id: row.id }, row.id)}>{busyId === row.id ? 'Working…' : 'Cancel'}</button></td></tr>)}</tbody></table></div></div>}
    {showForm && <div className="modal-scrim" onClick={() => setShowForm(false)}><form className="clinic-modal" onSubmit={submit} onClick={e => e.stopPropagation()}><div className="modal-header"><div><span className="eyebrow">CALENDAR</span><h2>New appointment</h2></div><button className="icon-link" type="button" onClick={() => setShowForm(false)}><X size={18} /></button></div><div className="form-grid"><label>Contact<select name="contact_id" required defaultValue=""><option value="" disabled>Select a contact</option>{contacts.map(c => <option key={c.id} value={c.id}><FullName first={c.first_name} last={c.last_name} /></option>)}</select></label><label>Visit type<input name="appointment_type" defaultValue="Clinic visit" /></label><label>Start (Eastern local time)<input name="starts_at" type="datetime-local" required /></label><label>End (Eastern local time)<input name="ends_at" type="datetime-local" required /></label></div><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button" disabled={!integrationReady || busyId === 'new'}>{busyId === 'new' ? 'Creating…' : 'Create visit'}</button></div></form></div>}
  </section>
}

export function ConversationsPage({ channel }) {
  const rows = useRows(() => supabase.from('conversations')
    .select('id,contact_id,provider,provider_conversation_id,channel,direction,language,status,started_at,ended_at,contacts(first_name,last_name)')
    .eq('channel', channel).order('started_at', { ascending: false }).limit(100), [channel])
  return <section className="clinic-page">
    <PageTitle title={channel === 'call' ? 'Inbound calls' : 'Inbound chat'} detail="Call and chat activity recorded in Supabase. Transcript storage is not enabled yet." />
    <div className={panel}>{rows.loading ? <Loading /> : rows.failed ? <ErrorBox /> : !rows.data.length ? <Empty title="No conversations yet" detail="New activity appears here after its webhook is connected." /> :
      <div className="table-scroll"><table className="clinic-table"><thead><tr><th>Contact</th><th>Started</th><th>Language</th><th>Status</th><th>Direction</th><th>Transcript</th></tr></thead><tbody>{rows.data.map(row => <tr key={row.id}><td>{row.contact_id ? <Link className="person-link" to={`/contacts/${row.contact_id}`}><strong>{row.contacts ? <FullName first={row.contacts.first_name} last={row.contacts.last_name} /> : 'Contact'}</strong></Link> : <span>Unlinked caller</span>}</td><td>{fmtDate(row.started_at)}</td><td><Pill>{(row.language || '—').toUpperCase()}</Pill></td><td><Pill tone={row.status === 'completed' ? 'green' : 'neutral'}>{row.status}</Pill></td><td>{row.direction}</td><td><span className="quiet-count">Not stored</span></td></tr>)}</tbody></table></div>}
    </div>
  </section>
}

export function TicketsPage() {
  const [statusFilter, setStatusFilter] = useState('open')
  const [rows, setRows] = useState({ data: [], loading: true, failed: false })
  async function refresh() {
    let query = supabase.from('tickets').select('id,contact_id,conversation_id,category,priority,status,assigned_to,created_at,contacts(first_name,last_name)')
      .order('created_at', { ascending: false }).limit(100)
    if (statusFilter !== 'all') query = query.eq('status', statusFilter)
    const { data, error } = await query
    setRows({ data: data || [], loading: false, failed: Boolean(error) })
  }
  useEffect(() => {
    refresh()
    const timer = window.setInterval(refresh, 30000)
    return () => window.clearInterval(timer)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter])
  async function changeStatus(id, status) {
    const { error } = await supabase.from('tickets').update({ status, closed_at: status === 'closed' ? new Date().toISOString() : null }).eq('id', id)
    if (error) { toast.error('Ticket could not be updated.'); return }
    toast.success('Ticket updated.')
    refresh()
  }
  return <section className="clinic-page">
    <PageTitle title="Tickets" detail="Staff follow-up requests. Call transcripts and medical details are not stored here." action={<select className="filter-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="open">Open</option><option value="in_progress">In progress</option><option value="waiting">Waiting</option><option value="closed">Closed</option><option value="all">All tickets</option></select>} />
    <div className={panel}>{rows.loading ? <Loading /> : rows.failed ? <ErrorBox /> : rows.data.length === 0 ? <Empty title="No tickets in this view" detail="New requests from calls and chat will appear here." /> : <div className="table-scroll"><table className="clinic-table"><thead><tr><th>Contact</th><th>Type</th><th>Priority</th><th>Created</th><th>Status</th><th>Next action</th></tr></thead><tbody>{rows.data.map(ticket => <tr key={ticket.id}><td><Link className="person-link" to={`/contacts/${ticket.contact_id}`}><strong>{ticket.contacts ? <FullName first={ticket.contacts.first_name} last={ticket.contacts.last_name} /> : 'Contact'}</strong></Link></td><td>{ticket.category}</td><td><Pill tone={ticket.priority === 'urgent' || ticket.priority === 'high' ? 'amber' : 'neutral'}>{ticket.priority}</Pill></td><td>{fmtDate(ticket.created_at)}</td><td><Pill tone={ticket.status === 'closed' ? 'green' : 'blue'}>{ticket.status.replace('_', ' ')}</Pill></td><td><select className="inline-select" value={ticket.status} onChange={e => changeStatus(ticket.id, e.target.value)}><option value="open">Open</option><option value="in_progress">In progress</option><option value="waiting">Waiting</option><option value="closed">Close ticket</option></select></td></tr>)}</tbody></table></div>}</div>
  </section>
}

export function KnowledgeBasePage() {
  const [rows, setRows] = useState({ data: [], loading: true, failed: false })
  const [language, setLanguage] = useState('en')
  const [showForm, setShowForm] = useState(false)
  async function refresh() {
    const { data, error } = await supabase.from('knowledge_base_documents')
      .select('id,slug,language,title,content,source_url,version,is_published,updated_at')
      .eq('language', language).order('updated_at', { ascending: false }).limit(100)
    setRows({ data: data || [], loading: false, failed: Boolean(error) })
  }
  useEffect(() => { refresh() }, [language])
  async function save(event) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    const { error } = await supabase.from('knowledge_base_documents').insert({
      slug: String(f.get('slug')).trim(), language,
      title: String(f.get('title')).trim(), content: String(f.get('content')).trim(),
      source_url: String(f.get('source_url') || '').trim() || null,
      is_published: f.get('is_published') === 'on',
    })
    if (error) { toast.error('The knowledge article could not be saved.'); return }
    toast.success('Knowledge article saved.')
    setShowForm(false)
    refresh()
  }
  return <section className="clinic-page">
    <PageTitle title="Knowledge base" detail="Approved public clinic information used by the front office agents." action={<button className="primary-button" onClick={() => setShowForm(true)}><Plus size={16} /> Add article</button>} />
    <div className="clinic-toolbar"><div className="language-tabs"><button className={language === 'en' ? 'selected' : ''} onClick={() => setLanguage('en')}>English</button><button className={language === 'es' ? 'selected' : ''} onClick={() => setLanguage('es')}>Español</button><button className={language === 'hu' ? 'selected' : ''} onClick={() => setLanguage('hu')}>Magyar</button></div><span className="form-note"><ShieldCheck size={14} /> Do not store patient data in knowledge articles.</span></div>
    <div className="kb-grid">{rows.loading ? <Loading /> : rows.failed ? <ErrorBox /> : rows.data.length === 0 ? <div className={panel}><Empty title="No articles for this language" detail="Add verified office information to start the shared knowledge base." /></div> : rows.data.map(row => <article className={panel} key={row.id}><div className="kb-card-top"><Pill tone={row.is_published ? 'green' : 'neutral'}>{row.is_published ? 'Published' : 'Draft'}</Pill><small>v{row.version}</small></div><h2>{row.title}</h2><p>{row.content}</p>{row.source_url && <a href={row.source_url} target="_blank" rel="noreferrer" className="text-link">Source page <ArrowUpRight size={13} /></a>}<small className="kb-updated">Updated {fmtDate(row.updated_at, { dateStyle: 'medium' })}</small></article>)}</div>
    {showForm && <div className="modal-scrim" onClick={() => setShowForm(false)}><form className="clinic-modal" onSubmit={save} onClick={e => e.stopPropagation()}><div className="modal-header"><div><span className="eyebrow">APPROVED CONTENT</span><h2>Knowledge article</h2></div><button type="button" className="icon-link" onClick={() => setShowForm(false)}><X size={18} /></button></div><div className="form-grid"><label>Article key<input name="slug" required placeholder="office-hours" /></label><label>Title<input name="title" required /></label><label className="wide-field">Public source URL<input name="source_url" type="url" placeholder="https://www.greaterdcspecialists.com/" /></label><label className="wide-field">Content<textarea name="content" required rows="7" /></label><label className="checkbox-row"><input name="is_published" type="checkbox" /> Publish to the agent knowledge base</label></div><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button">Save article</button></div></form></div>}
  </section>
}
