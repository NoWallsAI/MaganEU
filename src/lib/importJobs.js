import { supabase } from './supabase'
import { t } from './tableName'

export const ACTIVE_IMPORT_KEY = 'ioe_active_import_job_id'

export function getActiveJobId() {
  try {
    return localStorage.getItem(ACTIVE_IMPORT_KEY)
  } catch {
    return null
  }
}

export function setActiveJobId(id) {
  try {
    if (id) localStorage.setItem(ACTIVE_IMPORT_KEY, id)
    else localStorage.removeItem(ACTIVE_IMPORT_KEY)
  } catch {
    /* ignore */
  }
}

export function isActiveStatus(status) {
  return status === 'queued' || status === 'processing'
}

export async function createImportJob(totalRows) {
  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`

  const { data, error } = await supabase
    .from(t('import_jobs'))
    .insert({ id, total_rows: totalRows, status: 'processing' })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function fetchJob(id) {
  const { data, error } = await supabase
    .from(t('import_jobs'))
    .select('*')
    .eq('id', id)
    .single()
  if (error) return null
  return data
}

export async function markJobFailed(id, message) {
  await supabase
    .from(t('import_jobs'))
    .update({
      status: 'failed',
      error_message: message || 'Unknown error',
      completed_at: new Date().toISOString(),
    })
    .eq('id', id)
}
