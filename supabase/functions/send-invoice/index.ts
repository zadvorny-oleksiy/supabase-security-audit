// Sends an invoice email to a client. In this demo the "email" is written to the outbox table.
import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const { invoiceId, to } = await req.json()

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  const { data: invoice, error } = await supabase
    .from('invoices')
    .select('id, amount, currency, description, owner_id, public_token')
    .eq('id', invoiceId)
    .single()
  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const { data: owner } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', invoice.owner_id)
    .single()

  const appUrl = Deno.env.get('APP_URL') ?? 'http://localhost:5173'
  await supabase.from('outbox').insert({
    to_email: to,
    subject: `Invoice #${invoice.id} from ${owner?.full_name ?? 'your freelancer'}`,
    body: `${invoice.description}\nAmount: ${invoice.amount} ${invoice.currency}\nPay here: ${appUrl}/i/${invoice.public_token}`,
  })

  return new Response(JSON.stringify({ ok: true }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
})
