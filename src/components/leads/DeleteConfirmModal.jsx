import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Loader2, Trash2, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { t } from '../../lib/tableName'
import { Button } from '../ui/button'

// Permanently deletes ARCHIVED leads. The DB RLS policy (migration-008) only
// permits deleting archived leads WITHOUT a conversion, so leads that have a
// conversion are silently filtered out — we detect that via the returned ids
// and report how many were skipped.
export default function DeleteConfirmModal({ leads, onClose, onSuccess }) {
  const [loading, setLoading] = useState(false)
  const [confirmText, setConfirmText] = useState('')

  const ids = leads.map(l => l.id)
  const count = ids.length
  const canDelete = confirmText.trim().toUpperCase() === 'DELETE'

  async function handleConfirm() {
    if (!canDelete || loading) return
    setLoading(true)
    const { data, error } = await supabase
      .from(t('leads'))
      .delete()
      .in('id', ids)
      .select('id')
    setLoading(false)

    if (error) {
      toast.error('Failed to delete leads')
      return
    }

    const deleted = (data || []).length
    const skipped = count - deleted

    if (deleted > 0 && skipped === 0) {
      toast.success(`${deleted} lead${deleted !== 1 ? 's' : ''} permanently deleted`)
    } else if (deleted > 0 && skipped > 0) {
      toast.success(`${deleted} deleted · ${skipped} skipped (have a conversion — protected)`, { duration: 7000 })
    } else {
      toast.error(`Nothing deleted — ${skipped} lead${skipped !== 1 ? 's' : ''} ${skipped !== 1 ? 'have' : 'has'} a conversion and ${skipped !== 1 ? 'are' : 'is'} protected`, { duration: 7000 })
    }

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
          {/* Header */}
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
                  Delete {count > 1 ? `${count} leads` : 'lead'} permanently
                </h2>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                  This action cannot be undone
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

          {/* Warning */}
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
              {count > 1 ? 'These leads' : 'This lead'} and all related call analytics will be <strong style={{ color: 'var(--text-primary)' }}>permanently removed</strong>.
              {' '}Leads that have a conversion are protected and will be skipped automatically.
            </p>
          </div>

          {/* Single-lead identity */}
          {count === 1 && (
            <div style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 14,
              padding: '14px 16px',
              marginBottom: 20,
            }}>
              <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>{leads[0].name}</p>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{leads[0].phone}</p>
            </div>
          )}

          {/* Type-to-confirm */}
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

          {/* Actions */}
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
