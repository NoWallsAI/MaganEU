import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { ThemeProvider } from './context/ThemeContext'
import ProtectedRoute from './components/layout/ProtectedRoute'
import AppLayout from './components/layout/AppLayout'
import Login from './pages/Login'
import ResetPassword from './pages/ResetPassword'
import { AdminInvites, AdminRegistration } from './pages/AdminRegistration'
import {
  AppointmentsPage,
  ContactDetailPage,
  ContactsPage,
  ConversationsPage,
  DashboardPage,
  KnowledgeBasePage,
  TicketsPage,
} from './pages/ClinicPages'

function ConfigurationRequired() {
  return (
    <main className="config-screen">
      <div className="config-card">
        <span className="eyebrow">MAGANEU CONTROL CENTER</span>
        <h1>Supabase connection is required</h1>
        <p>Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in the deployment environment, then rebuild the site.</p>
      </div>
    </main>
  )
}

export default function App() {
  if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) {
    return <ConfigurationRequired />
  }

  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<AdminRegistration />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
            <Route index element={<Navigate to="/performance" replace />} />
            <Route path="/performance" element={<DashboardPage />} />
            <Route path="/admin-invites" element={<AdminInvites />} />
            <Route path="/contacts" element={<ContactsPage />} />
            <Route path="/contacts/:contactId" element={<ContactDetailPage />} />
            <Route path="/appointments" element={<AppointmentsPage />} />
            <Route path="/outbound" element={<AppointmentsPage outbound />} />
            <Route path="/calls" element={<ConversationsPage channel="call" />} />
            <Route path="/chat" element={<ConversationsPage channel="chat" />} />
            <Route path="/tickets" element={<TicketsPage />} />
            <Route path="/knowledge-base" element={<KnowledgeBasePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/performance" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" richColors closeButton />
    </ThemeProvider>
  )
}
