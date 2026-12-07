import { useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import { MessageCircle, Moon, Sun } from 'lucide-react'

const labels = { '/admin-invites': 'Admin invitations', '/performance': 'Overview', '/contacts': 'Contacts', '/appointments': 'Appointments', '/outbound': 'Outbound', '/calls': 'Calls', '/chat': 'Chat', '/tickets': 'Tickets', '/knowledge-base': 'Knowledge base' }

export default function Header() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  const { theme, toggleTheme } = useTheme()
  return <header className="clinic-header">
    <div className="clinic-header-title"><span className="clinic-header-label">MAGANEU · STAFF WORKSPACE</span><strong>{labels[pathname] || 'Contact record'}</strong></div>
    <div className="clinic-header-actions">
      <clinic-chat-launcher>
        <button type="button" className="secondary-button" aria-expanded="false">
          <MessageCircle size={16} aria-hidden="true" className="max-sm:hidden" />Talk with ai
        </button>
        <small role="status" />
      </clinic-chat-launcher>
      <button className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</button>
      <div className="clinic-user"><span>{(user?.email || 'Staff').slice(0, 1).toUpperCase()}</span><div><strong>{user?.user_metadata?.full_name || user?.email || 'Staff user'}</strong><small>Authenticated staff</small></div></div>
    </div>
  </header>
}
