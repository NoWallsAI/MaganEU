import { Activity, CalendarDays, ContactRound, Headphones, LogOut, MessageSquareText, Radio, ShieldCheck, Ticket, BookOpen } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { logout } from '../../lib/auth'
import { useAuth } from '../../context/AuthContext'

const links = [
  ['/performance', Activity, 'Overview'], ['/contacts', ContactRound, 'Contacts'],
  ['/appointments', CalendarDays, 'Appointments'], ['/outbound', Radio, 'Outbound'],
  ['/calls', Headphones, 'Calls'], ['/chat', MessageSquareText, 'Chat'],
  ['/tickets', Ticket, 'Tickets'], ['/knowledge-base', BookOpen, 'Knowledge base'],
]

export default function Sidebar() {
  const { adminAccess } = useAuth()
  const visibleLinks = adminAccess?.allowed ? [...links, ['/admin-invites', ShieldCheck, 'Admin invitations']] : links
  return <aside className="dashboard-sidebar">
    <div className="clinic-brand"><span className="brand-mark"><ShieldCheck size={20} /></span><div><strong>MaganEU</strong><small>CARE CONTROL CENTER</small></div></div>
    <div className="clinic-nav-label">CLINIC WORKSPACE</div>
    <nav>{visibleLinks.map(([to, Icon, label]) => <NavLink key={to} to={to} end={to === '/contacts'} className={({ isActive }) => `sidebar-nav-link${isActive ? ' is-active' : ''}`}><span className="sidebar-nav-content"><Icon size={17} /><span>{label}</span></span></NavLink>)}</nav>
    <div className="clinic-sidebar-footer">
      <div className="clinic-secure-status"><span /><div><strong>Secure workspace</strong><small>Staff access active</small></div></div>
      <button className="clinic-logout" onClick={() => logout()}><LogOut size={16} /><span>Sign out</span></button>
    </div>
  </aside>
}
