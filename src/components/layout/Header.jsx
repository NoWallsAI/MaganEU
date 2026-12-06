import { useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import { MessageCircle, Moon, Sun } from 'lucide-react'

const labels = { '/performance': 'Overview', '/contacts': 'Contacts', '/appointments': 'Appointments', '/outbound': 'Outbound', '/calls': 'Calls', '/chat': 'Chat', '/tickets': 'Tickets', '/knowledge-base': 'Knowledge base' }

export default function Header() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  const { theme, toggleTheme } = useTheme()
  return <header className="clinic-header">
    <div className="clinic-header-title"><span className="clinic-header-label">MAGANEU · STAFF WORKSPACE</span><strong>{labels[pathname] || 'Contact record'}</strong></div>
    <div className="clinic-header-actions">
      <a className="secondary-button" href="/clinic-chat.html" target="_blank" rel="noopener noreferrer" aria-label="Open Clinic chat in a new tab" title="Open Clinic chat"><MessageCircle size={16} aria-hidden="true" /><span className="max-sm:hidden">Clinic chat</span></a>
      <button className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</button>
      <div className="clinic-user"><span>{(user?.email || 'Staff').slice(0, 1).toUpperCase()}</span><div><strong>{user?.user_metadata?.full_name || user?.email || 'Staff user'}</strong><small>Authenticated staff</small></div></div>
    </div>
  </header>
}
