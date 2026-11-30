import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Loader2, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { t } from '../../lib/tableName'
import { Button } from '../ui/button'

export default function UnarchiveConfirmModal({ lead, onClose, onSuccess }) {
  const [loading, setLoading] = useState(false)

  async function handleConfirm() {
    setLoading(true)
    // ⚠ Csak grantelt UPDATE oszlopok (Phase 1 RLS column-level grants):
    //   name, phone, status, archived_at. Itt csak status + archived_at változik.
    const { error } = await supabase
      .from(t('leads'))
      .update({ status: 'pending', archived_at: null })
      .eq('id', lead.id)
    setLoading(false)

    if (error) {
      toast.error('Failed to un-archive lead')
    } else {
      toast.success('Lead un-archived')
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
          style={{
            width: '100%', maxWidth: 460,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-default)',
            borderRadius: 28,
            padding: '36px 36px 32px',
            boxShadow: '0 24px 64px rgba(0,0,0,0.18)',
          }}
        >
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{
                width: 44, height: 44, borderRadius: 12,
                background: 'var(--blue-soft)',
                color: 'var(--blue)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}>
                <RotateCcw size={20} strokeWidth={1.8} />
              </div>
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
                  Un-archive Lead
                </h2>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                  Move back to active list
                </p>
              </div>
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
              <X size={14} />
            </button>
          </div>

          {/* Body */}
          <div style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 14,
            padding: '16px 18px',
            marginBottom: 24,
          }}>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500 }}>Lead</p>
            <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>{lead.name}</p>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{lead.phone}</p>
          </div>

          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: 28 }}>
            This lead will be moved back to the active list with status <strong style={{ color: 'var(--text-primary)' }}>Pending</strong> and will be eligible for outbound calls again.
          </p>

          {/* Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <Button type="button" variant="outline" onClick={onClose} disabled={loading} style={{ height: 44, padding: '0 20px' }}>
              Cancel
            </Button>
            <Button type="button" onClick={handleConfirm} disabled={loading} style={{ height: 44, padding: '0 20px' }}>
              {loading ? <><Loader2 size={14} className="animate-spin" /> Un-archiving…</> : 'Un-archive'}
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
