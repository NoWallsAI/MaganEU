import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'

export default function AppLayout() {
  return <div className="dashboard-shell clinic-shell">
    <Sidebar />
    <div className="clinic-main app-content">
      <div className="dashboard-content-wrap">
        <Header />
        <main className="clinic-content"><Outlet /></main>
      </div>
    </div>
  </div>
}
