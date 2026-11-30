import { Activity, CalendarDays, ContactRound, Headphones, LogOut, MessageSquareText, Radio, ShieldCheck, Ticket, BookOpen } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { logout } from '../../lib/auth'

const links = [
  ['/performance', Activity, 'Overview'], ['/contacts', ContactRound, 'Contacts'],
  ['/appointments', CalendarDays, 'Appointments'], ['/outbound', Radio, 'Outbound'],
  ['/calls', Headphones, 'Calls'], ['/chat', MessageSquareText, 'Chat'],
  ['/tickets', Ticket, 'Tickets'], ['/knowledge-base', BookOpen, 'Knowledge base'],
]

export default function Sidebar() {
  return <aside className="clinic-sidebar">
    <div className="clinic-brand"><span className="brand-mark"><ShieldCheck size={20} /></span><div><strong>MaganEU</strong><small>CONTROL CENTER</small></div></div>
    <div className="clinic-nav-label">WORKSPACE</div>
    <nav>{links.map(([to, Icon, label]) => <NavLink key={to} to={to} className={({ isActive }) => `clinic-nav-link${isActive ? ' active' : ''}`}><Icon size={17} /><span>{label}</span></NavLink>)}</nav>
    <button className="clinic-logout" onClick={() => logout()}><LogOut size={16} />Sign out</button>
  </aside>
}
