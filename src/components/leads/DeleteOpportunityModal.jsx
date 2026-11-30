import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Loader2, Trash2, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { t } from '../../lib/tableName'
import { Button } from '../ui/button'

// Hard-delete archived conversions only. Does not delete the calling-list lead.
export default function DeleteOpportunityModal({ rows, onClose, onSuccess }) {
  const [loading, setLoading] = useState(false)
  const [confirmText, setConfirmText] = useState('')

  const ids = rows.map(r => r.id)
  const count = ids.length
  const canDelete = confirmText.trim().toUpperCase() === 'DELETE'

  async function handleConfirm() {
    if (!canDelete || loading) return
    setLoading(true)
    const { data, error } = await supabase
      .from(t('conversions'))
      .delete()
      .in('id', ids)
      .not('archived_at', 'is', null)
      .select('id')
    setLoading(false)

    if (error) {
      toast.error('Failed to delete opportunities')
      return
    }

    const deleted = (data || []).length
    if (deleted === 0) toast.error('Nothing deleted')
    else toast.success(`${deleted} opportunit${deleted !== 1 ? 'ies' : 'y'} permanently deleted`)

    onSuccess?.()
    onClose()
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
            width: '100%', maxWidth: 480,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-default)',
            borderRadius: 28,
            padding: '36px 36px 32px',
            boxShadow: '0 24px 64px rgba(0,0,0,0.18)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{
                width: 44, height: 44, borderRadius: 12,
                background: 'var(--red-soft, rgba(239,68,68,0.12))',
                color: 'var(--red, #ef4444)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}>
                <Trash2 size={20} strokeWidth={1.8} />
              </div>
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
                  Delete {count > 1 ? `${count} opportunities` : 'opportunity'} permanently
                </h2>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                  The calling-list lead is not deleted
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
              }}
            >
              <X size={14} />
            </button>
          </div>

          <div style={{
            display: 'flex', gap: 12, alignItems: 'flex-start',
            background: 'var(--red-soft, rgba(239,68,68,0.10))',
            border: '1px solid var(--red-border, rgba(239,68,68,0.25))',
            borderRadius: 14,
            padding: '14px 16px',
            marginBottom: 20,
          }}>
            <AlertTriangle size={18} strokeWidth={2} style={{ color: 'var(--red, #ef4444)', flexShrink: 0, marginTop: 1 }} />
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              This opportunity will be <strong style={{ color: 'var(--text-primary)' }}>permanently removed</strong>.
              {' '}The related calling-list lead stays.
            </p>
          </div>

          {count === 1 && (
            <div style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 14,
              padding: '14px 16px',
              marginBottom: 20,
            }}>
              <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>{rows[0].name}</p>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{rows[0].phone}</p>
            </div>
          )}

          <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
            Type <strong style={{ color: 'var(--text-primary)' }}>DELETE</strong> to confirm
          </label>
          <input
            autoFocus
            type="text"
            placeholder="DELETE"
            value={confirmText}
            onChange={e => setConfirmText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleConfirm() }}
            disabled={loading}
            style={{
              width: '100%', boxSizing: 'border-box',
              padding: '11px 14px', borderRadius: 10,
              border: '1px solid var(--border-default)',
              background: 'var(--bg-input, var(--bg-elevated))',
              color: 'var(--text-primary)', fontSize: 14, outline: 'none',
              marginBottom: 28, letterSpacing: '0.05em',
            }}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <Button type="button" variant="outline" onClick={onClose} disabled={loading} style={{ height: 44, padding: '0 20px' }}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={handleConfirm} disabled={loading || !canDelete} style={{ height: 44, padding: '0 20px', gap: 8 }}>
              {loading
                ? <><Loader2 size={14} className="animate-spin" /> Deleting…</>
                : <><Trash2 size={14} /> Delete permanently</>}
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
