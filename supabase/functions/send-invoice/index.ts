// Sends an invoice email to the invoice's client. In this demo the "email" is written to the outbox table.
// Only the owner of the invoice can send it, and only to the client's email on file.
import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('APP_URL') ?? 'http://localhost:5173',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  Vary: 'Origin',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  // 1. Who is calling? The anon key is also a valid JWT, so a real user session is required.
  const authHeader = req.headers.get('Authorization') ?? ''
  const userClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    },
  )
  const { data: auth } = await userClient.auth.getUser()
  if (!auth.user) return json({ error: 'Sign in required' }, 401)

  // 2. Validate input. The recipient is never taken from the request.
  const body = await req.json().catch(() => null)
  const invoiceId = Number(body?.invoiceId)
  if (!Number.isInteger(invoiceId) || invoiceId <= 0)
    return json({ error: 'Invalid invoiceId' }, 400)

  // 3. Read the invoice with the caller's own rights: RLS returns it only to its owner.
  const { data: invoice } = await userClient
    .from('invoices')
    .select('id, amount, currency, description, public_token, client:clients(email)')
    .eq('id', invoiceId)
    .maybeSingle()
  if (!invoice) return json({ error: 'Invoice not found' }, 404)

  const client = invoice.client as unknown as { email: string } | null
  if (!client?.email) return json({ error: 'This invoice has no client email' }, 400)
  const { data: owner } = await userClient
    .from('profiles')
    .select('full_name')
    .eq('id', auth.user.id)
    .single()

  // 4. Only now use the service role, for the outbox write that users cannot do themselves.
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )
  const appUrl = Deno.env.get('APP_URL') ?? 'http://localhost:5173'
  const { error } = await admin.from('outbox').insert({
    to_email: client.email,
    subject: `Invoice #${invoice.id} from ${owner?.full_name || 'your freelancer'}`,
    body: `${invoice.description}\nAmount: ${invoice.amount} ${invoice.currency}\nPay here: ${appUrl}/i/${invoice.public_token}`,
  })
  if (error) return json({ error: 'Could not send' }, 500)

  return json({ ok: true, to: client.email })
})
