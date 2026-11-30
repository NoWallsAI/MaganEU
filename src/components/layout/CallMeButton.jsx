import { useState } from 'react'
import { PhoneCall, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

// Demo-only sidebar button. Visible csak akkor, ha a `VITE_N8N_DEMO_LAUNCH_URL`
// env-változó be van állítva (a Fitcall IOE webapp esetén igen, az Own IOE
// webapp esetén üresen marad → button rejtve).
//
// Kattintásra azonnali POST a Demo Launch Trigger n8n webhook-jára (no body),
// ami létrehoz egy Retell outbound call-t Mark hardcode-olt számára.
export default function CallMeButton() {
  const url = import.meta.env.VITE_N8N_DEMO_LAUNCH_URL
  const [loading, setLoading] = useState(false)

  if (!url) return null

  async function fire() {
    if (loading) return
    setLoading(true)
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      toast.success('Call triggered', { duration: 3500 })
    } catch (err) {
      toast.error(`Could not trigger call: ${err?.message || 'unknown error'}`, { duration: 5000 })
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={fire}
      disabled={loading}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        padding: '12px 14px',
        borderRadius: 12,
        border: 'none',
        cursor: loading ? 'progress' : 'pointer',
        fontSize: 13,
        fontWeight: 700,
        letterSpacing: '-0.01em',
        color: '#fff',
        background: 'linear-gradient(135deg, var(--blue), var(--green))',
        boxShadow: '0 6px 20px var(--blue-glow), inset 0 1px 0 rgba(255,255,255,0.15)',
        transition: 'transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease',
        opacity: loading ? 0.85 : 1,
      }}
      onMouseEnter={e => {
        if (loading) return
        e.currentTarget.style.transform = 'translateY(-1px) scale(1.01)'
        e.currentTarget.style.boxShadow = '0 10px 28px var(--blue-glow), inset 0 1px 0 rgba(255,255,255,0.2)'
        e.currentTarget.style.filter = 'brightness(1.05)'
      }}
      onMouseLeave={e => {
        e.currentTarget.style.transform = 'none'
        e.currentTarget.style.boxShadow = '0 6px 20px var(--blue-glow), inset 0 1px 0 rgba(255,255,255,0.15)'
        e.currentTarget.style.filter = 'none'
      }}
      onMouseDown={e => {
        if (loading) return
        e.currentTarget.style.transform = 'translateY(0) scale(0.99)'
      }}
      onMouseUp={e => {
        if (loading) return
        e.currentTarget.style.transform = 'translateY(-1px) scale(1.01)'
      }}
    >
      {loading
        ? <><Loader2 size={15} className="animate-spin" /><span>Calling…</span></>
        : <><PhoneCall size={15} strokeWidth={2.2} /><span>Call me</span></>}
    </button>
  )
}
