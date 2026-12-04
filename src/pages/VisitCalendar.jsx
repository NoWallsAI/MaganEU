import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'
import OutboundToggle from '../components/layout/OutboundToggle'
import './VisitCalendar.css'

const zone = 'America/New_York'
const dateParts = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const localTime = value => dateParts.format(new Date(value)).replace(' ', 'T')
const today = () => localTime(Date.now()).slice(0, 10)
function shift(day, offset) {
  const d = new Date(day + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + offset)
  return d.toISOString().slice(0, 10)
}
function easternInstant(value) {
  const naive = Date.parse(value + ':00Z')
  const matches = [4, 5].map(hours => new Date(naive + hours * 3600000)).filter(d => localTime(d) === value)
  if (matches.length !== 1) throw Error('Choose an unambiguous Eastern time outside the daylight-saving transition.')
  return matches[0].toISOString()
}
const label = (day, options) => new Date(day + 'T12:00:00Z').toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })
const displayTime = value => localTime(value).slice(11)
const active = ['scheduled', 'confirmed']
export default function VisitCalendar({ outbound = false }) {
  const [day, setDay] = useState(today)
  const [rows, setRows] = useState([])
  const [slots, setSlots] = useState([])
  const [contacts, setContacts] = useState([])
  const [edit, setEdit] = useState(null)
  const [revision, reload] = useState(0)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const week = shift(day, -((new Date(day + 'T12:00Z').getUTCDay()+6)%7))
  const days = Array.from({length:7}, (_,i) => shift(week,i))
  useEffect(() => {
    let current = true
    async function read() {
      setLoading(true)
      try {
        const [visits, people, openings] = await Promise.all([
          supabase.from('appointments').select('*,contacts(first_name,last_name),visit_deliveries(id,kind,channel,status,due_at)').gte('starts_at',easternInstant(week+'T00:00')).lt('starts_at',easternInstant(shift(week,7)+'T00:00')).order('starts_at'),
          supabase.from('contacts').select('id,first_name,last_name,email,sms_consent_status').is('archived_at',null).order('last_name'),
          supabase.from('visit_slots').select('id,starts_at,ends_at,clinician,location,appointment_type').eq('withdrawn',false).is('appointment_id',null).gte('starts_at',easternInstant(week+'T00:00')).lt('starts_at',easternInstant(shift(week,7)+'T00:00')).order('starts_at')
        ])
        if (visits.error || people.error || openings.error) throw Error('Could not load the clinic calendar.')
        if (current) { setSlots(openings.data); setRows(visits.data); setContacts(people.data); setError('') }
      } catch(e) { if(current) setError(e.message) }
      finally { if(current) setLoading(false) }
    }
    read()
    const timer = setInterval(read,60000)
    return () => { current=false; clearInterval(timer) }
  },[week,revision])
  async function save(e) {
    e.preventDefault()
    if(busy) return
    const f = new FormData(e.currentTarget)
    setBusy(true)
    try {
      const starts_at=easternInstant(f.get('start')), ends_at=easternInstant(f.get('end'))
      if(ends_at<=starts_at) throw Error('End time must follow the start.')
      if(edit.slot) {
        const clinician=f.get('clinician').trim(), location=f.get('location').trim(), appointment_type=f.get('type').trim()
        if(new Date(starts_at)<=new Date()) throw Error('Choose a future opening.')
        const {error}=await supabase.from('visit_slots').insert({starts_at,ends_at,clinician,location,appointment_type})
        if(error) throw Error('Could not release this slot.')
        toast.success('Phone booking slot released.'); setEdit(null); setDay(f.get('start').slice(0,10)); reload(v=>v+1); return
      }
      const contact=contacts.find(p=>p.id===f.get('person'))
      if(f.has('sms') && contact?.sms_consent_status!=='opted_in') throw Error('The contact must have SMS consent before enabling texts.')
      if(f.has('email') && !contact?.email) throw Error('Add an email address to this contact first.')
      const data={contact_id:f.get('person'),clinician:f.get('clinician').trim(),location:f.get('location').trim(),appointment_type:f.get('type').trim(),starts_at,ends_at,status:f.get('status'),notify_email:f.has('email'),notify_sms:f.has('sms'),notify_call:f.has('call')}
      if(!data.clinician || !data.location || !data.appointment_type) throw Error('Enter a clinician, location and visit type.')
      const request=edit.id ? supabase.from('appointments').update(data).eq('id',edit.id).eq('updated_at',edit.updated_at) : supabase.from('appointments').insert(data)
      const result=await request.select('id').single()
      if(result.error) throw Error(result.error.code==='23P01'?'This clinician already has a visit at that time.':result.error.code==='PGRST116'?'Visit changed elsewhere. Reopen it and try again.':'Could not save this appointment.')
      toast.success('Appointment saved.')
      setEdit(null); setDay(f.get('start').slice(0,10)); reload(v=>v+1)
    } catch(e) {toast.error(e.message)} finally {setBusy(false)}
  }
  const visible=rows.filter(v=>localTime(v.starts_at).startsWith(day))
  return <section className="clinic-page visit-calendar">
    <div className="clinic-page-title"><div><span className="eyebrow">EASTERN TIME</span><h1>{outbound?'Outbound reminders':'Appointments'}</h1></div><div className="visit-nav">{!outbound && <button onClick={()=>setEdit({slot:true})}>Release phone slot</button>}<button className="primary-button" onClick={()=>setEdit({})}>New appointment</button></div></div>
    {outbound && <div className="clinic-card"><OutboundToggle /></div>}
    <div className="clinic-card"><div className="visit-nav"><button onClick={()=>setDay(shift(day,-7))} aria-label="Previous week">‹</button><strong>{label(week,{month:'short',day:'numeric'})} – {label(days[6],{month:'short',day:'numeric',year:'numeric'})}</strong><button onClick={()=>setDay(shift(day,7))} aria-label="Next week">›</button><button onClick={()=>setDay(today())}>Today</button><input aria-label="Jump to date" type="date" value={day} onChange={e=>e.target.value&&setDay(e.target.value)}/></div>
    <div className="visit-week">{days.map(d=><button key={d} aria-pressed={day===d} onClick={()=>setDay(d)}><small>{label(d,{weekday:'short'})}</small><strong>{d.slice(-2)}</strong><small>{rows.filter(v=>active.includes(v.status)&&localTime(v.starts_at).startsWith(d)).length} visits</small></button>)}</div></div>
    <div className="clinic-card"><h2>{label(day,{weekday:'long',month:'long',day:'numeric'})}</h2>
    {error ? <p role="alert">{error}</p> : loading ? <p>Loading…</p> : !visible.length ? <p>No appointments for this day.</p> : visible.map(v=><article className="visit-line" key={v.id}><div><strong>{displayTime(v.starts_at)} – {displayTime(v.ends_at)} · {v.contacts?.first_name} {v.contacts?.last_name}</strong><p>{v.appointment_type} · {v.clinician} · {v.location} · {v.status}</p>
    {outbound && <ul>{v.visit_deliveries.filter(j=>j.status!=='superseded').sort((a,b)=>a.due_at.localeCompare(b.due_at)).map(j=><li key={j.id}>{j.channel.toUpperCase()} · {j.kind} · {localTime(j.due_at).replace('T',' ')} ET · {j.status}</li>)}</ul>}</div><button className="secondary-button" onClick={()=>setEdit(v)}>Manage</button></article>)}</div>
    {!outbound && slots.some(v=>localTime(v.starts_at).startsWith(day)) && <div className="clinic-card"><h2>Released phone slots</h2>{slots.filter(v=>localTime(v.starts_at).startsWith(day)).map(v=><div key={v.id} className="visit-line"><span>{displayTime(v.starts_at)} – {displayTime(v.ends_at)} · {v.clinician} · {v.location} · {v.appointment_type}</span><button className="secondary-button" onClick={async()=>{const {error}=await supabase.from('visit_slots').update({withdrawn:true}).eq('id',v.id).is('appointment_id',null).select('id').single(); if(error) toast.error('Slot changed. Refresh the calendar.'); reload(n=>n+1)}}>Withdraw</button></div>)}</div>}
    {edit && <div className="modal-scrim"><form className="clinic-modal visit-form" onSubmit={save} aria-label="Appointment editor"><h2>{edit.slot?'Release phone slot':edit.id?'Manage appointment':'New appointment'}</h2><div className="form-grid">
    {!edit.slot && <label>Patient<select name="person" required defaultValue={edit.contact_id||''}><option value="">Select contact</option>{contacts.map(c=><option key={c.id} value={c.id}>{c.last_name}, {c.first_name}</option>)}</select></label>}
    <label>Clinician<input name="clinician" required defaultValue={edit.clinician||''}/></label>
    <label>Location / room<input name="location" required defaultValue={edit.location||''}/></label>
    <label>Visit type<input name="type" required defaultValue={edit.appointment_type||'Clinic visit'}/></label>
    <label>Start (Eastern)<input type="datetime-local" name="start" required defaultValue={edit.id?localTime(edit.starts_at):day+'T09:00'}/></label>
    <label>End (Eastern)<input type="datetime-local" name="end" required defaultValue={edit.id?localTime(edit.ends_at):day+'T09:30'}/></label>
    {!edit.slot && <label>Status<select name="status" defaultValue={edit.status||'scheduled'}>{['scheduled','confirmed','cancelled','completed','no_show',...(edit.status==='rescheduled'?['rescheduled']:[])].map(s=><option key={s}>{s}</option>)}</select></label>}</div>
    {!edit.slot && <fieldset><legend>Patient notifications</legend>{[['sms','SMS confirmation and reminder'],['email','Email confirmation and reminder'],['call','Reminder call 24 hours before']].map(([key,title])=><label key={key}><input type="checkbox" name={key} defaultChecked={edit['notify_'+key]||false}/> {title}</label>)}</fieldset>}
    <div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setEdit(null)}>Close</button><button className="primary-button" disabled={busy}>{busy?'Saving…':edit.slot?'Release slot':'Save appointment'}</button></div></form></div>}
  </section>
}

