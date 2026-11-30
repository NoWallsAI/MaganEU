import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { periodLabel } from '../../lib/clientReport'

const box = {
  padding: '28px 32px',
  borderRadius: 20,
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-default)',
}

export default function WhatHappened({ report, isAdmin, onSave, onPublish }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(report?.body || '')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setDraft(report?.body || '')
    setEditing(false)
  }, [report?.id, report?.body])

  if (!report) return null

  async function save() {
    setBusy(true)
    try {
      await onSave(report.id, draft)
      setEditing(false)
    } finally {
      setBusy(false)
    }
  }

  async function togglePublish() {
    setBusy(true)
    try {
      await onPublish(report.id, report.status === 'published' ? 'draft' : 'published')
    } finally {
      setBusy(false)
    }
  }

  const empty = !(report.body || '').trim()

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
            What happened
          </h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            {periodLabel(report)}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {isAdmin && (
            <Badge variant={report.status === 'published' ? 'success' : 'warning'}>
              {report.status === 'published' ? 'Published' : 'Draft'}
            </Badge>
          )}
          {isAdmin && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={togglePublish}
              >
                {report.status === 'published' ? 'Unpublish' : 'Publish'}
              </Button>
              {!editing && (
                <Button type="button" size="sm" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {editing && isAdmin ? (
        <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <textarea
            value={draft}
            onChange={e => setDraft(e.target.value)}
            placeholder="Developments, script changes, results..."
            style={{
              width: '100%',
              minHeight: 200,
              resize: 'vertical',
              border: 'none',
              outline: 'none',
              background: 'transparent',
              fontSize: 15,
              lineHeight: 1.75,
              color: 'var(--text-primary)',
              fontFamily: 'inherit',
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => { setDraft(report.body || ''); setEditing(false) }}
            >
              Cancel
            </Button>
            <Button type="button" size="sm" disabled={busy} onClick={save}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : null}
              Save
            </Button>
          </div>
        </div>
      ) : (
        <div style={box}>
          {empty ? (
            <p style={{ fontSize: 15, lineHeight: 1.75, color: 'var(--text-muted)' }}>
              {isAdmin ? 'No notes yet. Click Edit to write this period up.' : 'No notes for this period.'}
            </p>
          ) : (
            <p style={{
              fontSize: 15,
              lineHeight: 1.75,
              color: 'var(--text-primary)',
              whiteSpace: 'pre-wrap',
              margin: 0,
            }}>
              {report.body}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
