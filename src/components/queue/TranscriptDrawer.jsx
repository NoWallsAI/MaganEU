import { motion, AnimatePresence } from 'framer-motion'
import { X, Phone, Mail, ExternalLink, Calendar, User, Building2 } from 'lucide-react'
import TierBadge from '../ui/TierBadge'
import PriorityBadge from '../ui/PriorityBadge'

// `YYYY-MM-DD HH:mm` a böngésző (= user) helyi időzónájába konvertálva.
// A getFullYear/getMonth/...getMinutes mind helyi TZ-ben dolgoznak,
// így a DB-ben tárolt UTC TIMESTAMPTZ automatikusan a userre fordul.
function formatLocalDateTime(value) {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function InfoRow({ icon: Icon, label, value }) {
  if (!value) return null
  return (
    <div style={{
      display: 'flex', alignItems: 'flex-start', gap: 16,
      padding: '16px 16px',
      borderBottom: '1px solid var(--border-subtle)',
    }}
    className="last:border-0"
    >
      <div style={{
        width: 36, height: 36, borderRadius: 10,
        background: 'var(--bg-app)',
        border: '1px solid var(--border-default)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        <Icon size={15} style={{ color: 'var(--text-muted)' }} />
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <p style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 5 }}>
          {label}
        </p>
        <p style={{ fontSize: 14, color: 'var(--text-primary)', fontWeight: 500, wordBreak: 'break-all' }}>
          {value}
        </p>
      </div>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
        {title}
      </p>
      {children}
    </div>
  )
}

export default function TranscriptDrawer({ conv, onClose }) {
  return (
    <AnimatePresence>
      {conv && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            style={{ position: 'fixed', inset: 0, zIndex: 40, background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(3px)' }}
          />

          <motion.aside
            key="drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            style={{
              position: 'fixed', top: 0, right: 0, bottom: 0, zIndex: 50,
              width: '100%', maxWidth: 540,
              background: 'var(--bg-surface)',
              borderLeft: '1px solid var(--border-default)',
              display: 'flex', flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 0 60px rgba(0,0,0,0.35)',
            }}
          >
            {/* ── Header ── */}
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
              padding: '20px 28px',
              borderBottom: '1px solid var(--border-subtle)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <TierBadge tier={conv.tier} />
                {conv.follow_up_priority && <PriorityBadge priority={conv.follow_up_priority} />}
              </div>
              <button
                onClick={onClose}
                style={{
                  width: 34, height: 34, borderRadius: 10,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-default)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'var(--text-muted)', cursor: 'pointer', flexShrink: 0,
                  transition: 'all 0.15s',
                }}
              >
                <X size={15} />
              </button>
            </div>

            {/* ── Scrollable body ── */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '28px 28px', display: 'flex', flexDirection: 'column', gap: 28 }}>

              {/* Contact info */}
              <Section title="Contact Information">
                <div style={{ background: 'var(--bg-elevated)', borderRadius: 16, border: '1px solid var(--border-default)', overflow: 'hidden' }}>
                  <InfoRow icon={User}         label="Name"      value={conv.name} />
                  <InfoRow icon={Building2}    label="Company"   value={conv.company} />
                  <InfoRow icon={Phone}        label="Phone"     value={conv.phone} />
                  <InfoRow icon={Mail}         label="Email"     value={conv.email} />
                  <InfoRow icon={ExternalLink} label="LinkedIn"  value={conv.linkedin_url} />
                  <InfoRow icon={Calendar}     label="Contacted" value={formatLocalDateTime(conv.last_contacted_at)} />
                </div>
              </Section>

              {/* Custom fields */}
              {conv.custom_fields && Object.keys(conv.custom_fields).length > 0 && (
                <Section title="Custom Fields">
                  <div style={{ background: 'var(--bg-elevated)', borderRadius: 16, border: '1px solid var(--border-default)', padding: '4px 0' }}>
                    {Object.entries(conv.custom_fields).map(([k, v]) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)' }} className="last:border-0">
                        <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 500, textTransform: 'capitalize' }}>{k.replace(/_/g, ' ')}</span>
                        <span style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>{String(v)}</span>
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {/* AI Summary */}
              {conv.conversation_summary && (
                <Section title="AI Summary">
                  <div style={{ background: 'var(--bg-elevated)', borderRadius: 16, padding: '20px 20px', border: '1px solid var(--border-default)' }}>
                    <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.75 }}>
                      {conv.conversation_summary}
                    </p>
                  </div>
                </Section>
              )}

              {/* Transcript */}
              {conv.transcript && (
                <Section title="Conversation Transcript">
                  <div style={{
                    background: 'var(--bg-elevated)', borderRadius: 16,
                    padding: '20px 20px', border: '1px solid var(--border-default)',
                    maxHeight: 400, overflowY: 'auto',
                    display: 'flex', flexDirection: 'column', gap: 8,
                    fontFamily: 'monospace', fontSize: 12,
                  }}>
                    {conv.transcript.split('\n').map((line, i) => {
                      const isAgent = line.startsWith('Agent:')
                      const isUser  = line.startsWith('User:')
                      return (
                        <p key={i} style={{
                          lineHeight: 1.65,
                          color: isAgent ? 'var(--blue)' : isUser ? 'var(--text-primary)' : 'var(--text-muted)',
                        }}>
                          {line}
                        </p>
                      )
                    })}
                  </div>
                </Section>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
