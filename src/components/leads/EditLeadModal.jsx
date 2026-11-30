import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { t } from '../../lib/tableName'
import { Input } from '../ui/input'
import { Button } from '../ui/button'

export default function EditLeadModal({ lead, onClose, onSuccess }) {
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    name:         lead.name         || '',
    phone:        lead.phone        || '',
    company:      lead.company      || '',
    email:        lead.email        || '',
    linkedin_url: lead.linkedin_url || '',
    job_title:    lead.job_title    || '',
    website:      lead.website      || '',
    industry:     lead.industry     || '',
  })

  function handleChange(e) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.name.trim() || !form.phone.trim()) {
      toast.error('Name and phone are required')
      return
    }
    setLoading(true)
    // ⚠ Csak grantelt UPDATE oszlopok (Phase 1 + migration-002 RLS column-level grants):
    //   name, phone, status, archived_at, company, email, linkedin_url, job_title, website, industry.
    const { error } = await supabase
      .from(t('leads'))
      .update({
        name:         form.name,
        phone:        form.phone,
        company:      form.company      || null,
        email:        form.email        || null,
        linkedin_url: form.linkedin_url || null,
        job_title:    form.job_title    || null,
        website:      form.website      || null,
        industry:     form.industry     || null,
      })
      .eq('id', lead.id)
    setLoading(false)

    if (error) {
      toast.error('Failed to update lead')
    } else {
      toast.success('Lead updated successfully')
      onSuccess?.()
      onClose()
    }
  }

  return (
    <AnimatePresence>
      <motion.div
        key="backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <motion.div
          key="modal"
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          onClick={e => e.stopPropagation()}
          className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-3xl shadow-2xl"
          style={{ maxWidth: 640, padding: '40px 48px', maxHeight: '90vh', overflowY: 'auto' }}
        >
          <div className="flex items-center justify-between" style={{ marginBottom: 32 }}>
            <div>
              <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Edit Lead</h2>
              <p className="text-sm text-[var(--text-muted)]" style={{ marginTop: 6 }}>Update lead information and profile</p>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-lg bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <X size={15} />
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            {/* ── Contact info — required ── */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <Field label="Full Name" required>
                <Input name="name" value={form.name} onChange={handleChange} required />
              </Field>
              <Field label="Phone" required>
                <Input name="phone" value={form.phone} onChange={handleChange} required />
              </Field>
            </div>

            {/* Section divider */}
            <SectionLabel>Profile</SectionLabel>

            {/* ── Profile info — optional ── */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <Field label="Company">
                <Input name="company" value={form.company} onChange={handleChange} placeholder="e.g. Acme Corp" />
              </Field>
              <Field label="Job Title">
                <Input name="job_title" value={form.job_title} onChange={handleChange} placeholder="e.g. VP of Sales" />
              </Field>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <Field label="Email">
                <Input name="email" type="email" value={form.email} onChange={handleChange} placeholder="name@company.com" />
              </Field>
              <Field label="Industry">
                <Input name="industry" value={form.industry} onChange={handleChange} placeholder="e.g. SaaS / FinTech" />
              </Field>
            </div>

            <Field label="LinkedIn URL">
              <Input name="linkedin_url" type="url" value={form.linkedin_url} onChange={handleChange} placeholder="https://linkedin.com/in/…" />
            </Field>

            <Field label="Website">
              <Input name="website" type="url" value={form.website} onChange={handleChange} placeholder="https://company.com" />
            </Field>

            {/* ── Actions ── */}
            <div className="flex justify-end" style={{ paddingTop: 16, gap: 12 }}>
              <Button type="button" variant="outline" onClick={onClose} disabled={loading} style={{ height: 44, paddingLeft: 24, paddingRight: 24, fontSize: 14 }}>Cancel</Button>
              <Button type="submit" disabled={loading} style={{ height: 44, paddingLeft: 24, paddingRight: 24, fontSize: 14 }}>
                {loading ? <><Loader2 size={14} className="animate-spin" /> Saving…</> : 'Save Changes'}
              </Button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

function Field({ label, required, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <label className="text-[12.5px] font-semibold text-[var(--text-secondary)]">
        {label}
        {required && <span className="text-[var(--red)]" style={{ marginLeft: 4 }}>*</span>}
      </label>
      {children}
    </div>
  )
}

function SectionLabel({ children }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12,
      marginTop: 4,
    }}>
      <span style={{
        fontSize: 11,
        fontWeight: 700,
        color: 'var(--text-muted)',
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
      }}>{children}</span>
      <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
    </div>
  )
}
