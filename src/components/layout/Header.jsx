import { useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

const labels = { '/performance': 'Overview', '/contacts': 'Contacts', '/appointments': 'Appointments', '/outbound': 'Outbound', '/calls': 'Calls', '/chat': 'Chat', '/tickets': 'Tickets', '/knowledge-base': 'Knowledge base' }

export default function Header() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  return <header className="clinic-header"><div><span className="clinic-header-label">GREATER DC · FRONT OFFICE</span><strong>{labels[pathname] || 'Contact record'}</strong></div><div className="clinic-user"><span>{(user?.email || 'Staff').slice(0, 1).toUpperCase()}</span><div><strong>{user?.user_metadata?.full_name || user?.email || 'Staff user'}</strong><small>Authenticated staff</small></div></div></header>
}
