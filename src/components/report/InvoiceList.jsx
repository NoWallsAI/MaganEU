import { useEffect, useRef, useState } from 'react'
import { Download, FileText, Loader2, Trash2, Upload } from 'lucide-react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { supabase } from '../../lib/supabase'
import { t } from '../../lib/tableName'
import { fileStoragePath, isPdfFile, REPORT_BUCKET } from '../../lib/clientReport'
import DeleteFileModal from './DeleteFileModal'

export default function InvoiceList({ reportId, files, isAdmin, onChanged }) {
  const inputRef = useRef(null)
  const replaceRef = useRef(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [replaceTarget, setReplaceTarget] = useState(null)

  async function download(file) {
    setError(null)
    const { data, error: err } = await supabase.storage
      .from(REPORT_BUCKET)
      .createSignedUrl(file.storage_path, 60)
    if (err || !data?.signedUrl) {
      setError(err?.message || 'Could not open the PDF.')
      return
    }
    window.open(data.signedUrl, '_blank', 'noopener')
  }

  async function uploadNew(file) {
    const check = isPdfFile(file)
    if (!check.ok) {
      setError(check.reason)
      return
    }
    setBusy(true)
    setError(null)
    const fileId = crypto.randomUUID()
    const path = fileStoragePath(reportId, fileId)
    const up = await supabase.storage.from(REPORT_BUCKET).upload(path, file, {
      contentType: 'application/pdf',
      upsert: false,
    })
    if (up.error) {
      setBusy(false)
      setError(up.error.message)
      return
    }
    const { error: insErr } = await supabase.from(t('client_report_files')).insert({
      id: fileId,
      report_id: reportId,
      file_name: file.name,
      storage_path: path,
      note: note.trim() || null,
    })
    setBusy(false)
    if (insErr) {
      await supabase.storage.from(REPORT_BUCKET).remove([path])
      setError(insErr.message)
      return
    }
    setNote('')
    onChanged()
  }

  async function replaceFile(fileRow, file) {
    const check = isPdfFile(file)
    if (!check.ok) {
      setError(check.reason)
      return
    }
    setBusy(true)
    setError(null)
    const fileId = crypto.randomUUID()
    const path = fileStoragePath(reportId, fileId)
    const up = await supabase.storage.from(REPORT_BUCKET).upload(path, file, {
      contentType: 'application/pdf',
      upsert: false,
    })
    if (up.error) {
      setBusy(false)
      setError(up.error.message)
      return
    }
    const { error: updErr } = await supabase
      .from(t('client_report_files'))
      .update({ file_name: file.name, storage_path: path })
      .eq('id', fileRow.id)
    if (updErr) {
      await supabase.storage.from(REPORT_BUCKET).remove([path])
      setBusy(false)
      setError(updErr.message)
      return
    }
    if (fileRow.storage_path && fileRow.storage_path !== path) {
      await supabase.storage.from(REPORT_BUCKET).remove([fileRow.storage_path])
    }
    setBusy(false)
    setReplaceTarget(null)
    onChanged()
  }

  async function confirmDelete() {
    if (!pendingDelete) return
    setBusy(true)
    setError(null)
    const path = pendingDelete.storage_path
    if (path) {
      const delStore = await supabase.storage.from(REPORT_BUCKET).remove([path])
      if (delStore.error) {
        setBusy(false)
        setError(delStore.error.message)
        return
      }
    }
    const { error: delErr } = await supabase
      .from(t('client_report_files'))
      .delete()
      .eq('id', pendingDelete.id)
    setBusy(false)
    if (delErr) {
      setError(delErr.message)
      return
    }
    setPendingDelete(null)
    onChanged()
  }

  async function saveNote(file, value) {
    const { error: err } = await supabase
      .from(t('client_report_files'))
      .update({ note: value.trim() || null })
      .eq('id', file.id)
    if (err) setError(err.message)
    else onChanged()
  }

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
          Invoices
        </h2>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
          PDF files for this period. Optional note, for example September invoice.
        </p>
      </div>

      {isAdmin && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
          padding: '16px 18px',
          borderRadius: 16,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-default)',
        }}>
          <Input
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Note (optional)"
            style={{ maxWidth: 280 }}
          />
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            hidden
            onChange={e => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) uploadNew(f)
            }}
          />
          <Button
            type="button"
            size="sm"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            Upload PDF
          </Button>
        </div>
      )}

      <input
        ref={replaceRef}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        onChange={e => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f && replaceTarget) replaceFile(replaceTarget, f)
        }}
      />

      {error && (
        <p style={{ fontSize: 13, color: 'var(--red)' }}>{error}</p>
      )}

      {(!files || files.length === 0) ? (
        <div style={{
          padding: '28px 32px',
          borderRadius: 20,
          background: 'var(--bg-surface)',
          border: '1px dashed var(--border-default)',
          color: 'var(--text-muted)',
          fontSize: 14,
        }}>
          No invoices for this period.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {files.map(file => (
            <InvoiceRow
              key={file.id}
              file={file}
              isAdmin={isAdmin}
              busy={busy}
              onDownload={() => download(file)}
              onReplace={() => {
                setReplaceTarget(file)
                replaceRef.current?.click()
              }}
              onDelete={() => setPendingDelete(file)}
              onNoteBlur={value => saveNote(file, value)}
            />
          ))}
        </div>
      )}

      {isAdmin && (
        <DeleteFileModal
          file={pendingDelete}
          busy={busy}
          onClose={() => !busy && setPendingDelete(null)}
          onConfirm={confirmDelete}
        />
      )}
    </section>
  )
}

function InvoiceRow({ file, isAdmin, busy, onDownload, onReplace, onDelete, onNoteBlur }) {
  const [note, setNote] = useState(file.note || '')

  useEffect(() => {
    setNote(file.note || '')
  }, [file.id, file.note])

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      padding: '16px 18px',
      borderRadius: 16,
      background: 'var(--bg-surface)',
      border: '1px solid var(--border-default)',
      flexWrap: 'wrap',
    }}>
      <div style={{
        width: 40, height: 40, borderRadius: 10,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'var(--red-soft)', color: 'var(--red)', flexShrink: 0,
      }}>
        <FileText size={18} />
      </div>
      <div style={{ flex: 1, minWidth: 180 }}>
        <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
          {file.file_name}
        </p>
        {isAdmin ? (
          <input
            value={note}
            onChange={e => setNote(e.target.value)}
            onBlur={() => {
              if (note !== (file.note || '')) onNoteBlur(note)
            }}
            placeholder="Note (optional)"
            style={{
              marginTop: 6,
              width: '100%',
              border: 'none',
              outline: 'none',
              background: 'transparent',
              fontSize: 12,
              color: 'var(--text-muted)',
            }}
          />
        ) : (
          file.note && (
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{file.note}</p>
          )
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Button type="button" variant="outline" size="sm" onClick={onDownload} disabled={busy}>
          <Download size={14} />
          Download
        </Button>
        {isAdmin && (
          <>
            <Button type="button" variant="outline" size="sm" onClick={onReplace} disabled={busy}>
              Replace
            </Button>
            <Button type="button" variant="destructive" size="sm" onClick={onDelete} disabled={busy}>
              <Trash2 size={14} />
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
