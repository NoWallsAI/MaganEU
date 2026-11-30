import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'

export default function AppLayout() {
  return <div className="app-shell clinic-shell">
    <Sidebar />
    <div className="clinic-main"><Header /><main className="clinic-content"><Outlet /></main></div>
  </div>
}
