import { motion, AnimatePresence } from 'framer-motion'
import { X, Loader2 } from 'lucide-react'
import { Button } from '../ui/button'

export default function DeleteFileModal({ file, busy, onClose, onConfirm }) {
  if (!file) return null

  return (
    <AnimatePresence>
      <motion.div
        key="backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={busy ? undefined : onClose}
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <motion.div
          key="modal"
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          onClick={e => e.stopPropagation()}
          className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-3xl shadow-2xl"
          style={{ maxWidth: 420, padding: '32px 36px' }}
        >
          <div className="flex items-center justify-between" style={{ marginBottom: 16 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>
              Delete invoice
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
            >
              <X size={18} />
            </button>
          </div>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 24 }}>
            Delete <strong style={{ color: 'var(--text-primary)' }}>{file.file_name}</strong>?
            This cannot be undone.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="button" variant="danger" onClick={onConfirm} disabled={busy}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : null}
              Delete PDF
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
