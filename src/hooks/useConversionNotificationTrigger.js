// ════════════════════════════════════════════════════════════════════════════
// useConversionNotificationTrigger
// ════════════════════════════════════════════════════════════════════════════
//
// Realtime hook that watches the `{prefix}leads` table for UPDATE events.
// Fires the n8n "Conversion Notification Trigger" webhook the moment a lead
// transitions to `status = 'completed'` for the first time AND has not yet
// been notified (`notification_sent = false`).
//
// The n8n workflow then atomically claims the lead (PATCH with
// `notification_sent=false` filter) so race conditions across multiple
// open tabs are impossible to produce duplicate SMS / email notifications.
//
// Mounted from AppLayout (behind ProtectedRoute) so the subscription is
// only active for authenticated sessions.
// ════════════════════════════════════════════════════════════════════════════

import { useEffect, useRef } from 'react'
import { isPreviewMode, supabase } from '../lib/supabase'
import { TABLE_PREFIX, t } from '../lib/tableName'

const WEBHOOK_URL = import.meta.env.VITE_N8N_CONVERSION_NOTIFICATION_URL

// Strip trailing underscore from TABLE_PREFIX → "own_" → "own", "fitcall_" → "fitcall"
const TENANT = TABLE_PREFIX.replace(/_$/, '')

export function useConversionNotificationTrigger() {
  const firedRef = useRef(new Set())

  useEffect(() => {
    if (isPreviewMode || !WEBHOOK_URL) {
      console.warn(
        '[conversion-notification-trigger] VITE_N8N_CONVERSION_NOTIFICATION_URL not set — trigger disabled.'
      )
      return undefined
    }
    // Single-tenant (cold-list) deployment runs prefix-less, so TENANT may be
    // an empty string. That is expected here — the n8n Conversion Notification
    // Trigger uses hard-coded prefix-less table names and does not depend on the
    // `tenant` value, so we intentionally do NOT bail out when TENANT is empty.

    const tableName = t('leads')

    const channel = supabase
      .channel(`conversion-notification-trigger-${tableName}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: tableName,
        },
        async (payload) => {
          const newRow = payload.new
          const oldRow = payload.old

          if (!newRow || !oldRow) return

          const justCompleted =
            newRow.status === 'completed' &&
            newRow.notification_sent === false &&
            oldRow.status !== 'completed'

          if (!justCompleted) return

          if (firedRef.current.has(newRow.id)) return
          firedRef.current.add(newRow.id)

          try {
            const res = await fetch(WEBHOOK_URL, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                tenant: TENANT,
                lead_id: newRow.id,
              }),
            })
            if (!res.ok) {
              console.error(
                '[conversion-notification-trigger] webhook returned',
                res.status
              )
              firedRef.current.delete(newRow.id)
            } else {
              console.log(
                '[conversion-notification-trigger] fired for lead',
                newRow.id,
                `(tenant=${TENANT})`
              )
            }
          } catch (err) {
            console.error(
              '[conversion-notification-trigger] webhook failed',
              err
            )
            firedRef.current.delete(newRow.id)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])
}
