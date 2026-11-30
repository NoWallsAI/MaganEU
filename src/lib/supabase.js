import { createClient } from '@supabase/supabase-js'

const supabaseUrl  = import.meta.env.VITE_SUPABASE_URL
const supabaseKey  = import.meta.env.VITE_SUPABASE_ANON_KEY

// Let the visual dashboard run locally without credentials. Data and auth are
// explicitly mocked in this mode; configured deployments still use Supabase.
export const isPreviewMode = !supabaseUrl || !supabaseKey
export const supabase = isPreviewMode ? null : createClient(supabaseUrl, supabaseKey)
