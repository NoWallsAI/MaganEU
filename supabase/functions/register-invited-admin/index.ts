import { createClient } from 'npm:@supabase/supabase-js@2.100.1'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}
function reply(status: number, message: string) {
  return Response.json({ message }, { status, headers })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers })
  if (req.method !== 'POST') return reply(405, 'Method not allowed.')
  const input = await req.json().catch(() => null)
  const { email, password, name, token } = input ?? {}
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof name !== 'string' || !name.trim() || name.length > 100 ||
      typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token) ||
      typeof password !== 'string' || password.length < 12 || new TextEncoder().encode(password).length > 72) {
    return reply(400, 'Check your invitation and registration details.')
  }
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  const digest = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('')
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: valid, error: validationError } = await supabase.rpc('valid_admin_registration_invite', {
    recipient: email, digest,
  })
  if (validationError) return reply(503, 'Registration is temporarily unavailable.')
  if (!valid) return reply(400, 'This invitation is invalid, expired or already used. Request a new one.')
  // Only an admin-issued invitation delivered to this email may confirm it.
  // The database consumes the invitation and creates the profile in the Auth insert transaction.
  const { error } = await supabase.auth.admin.createUser({
    email: email.toLowerCase(), password, email_confirm: true,
    user_metadata: { full_name: name.trim() }, app_metadata: { maganeu_invite_digest: digest },
  })
  if (error) return reply(400, 'Registration could not be completed. Sign in if already registered, or ask for a new invitation.')
  return reply(201, 'Account created.')
})
