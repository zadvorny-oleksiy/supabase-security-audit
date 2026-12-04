import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { Markdown } from '../components/Markdown'
import { Button, Card, StatusBadge } from '../components/ui'
import { supabase } from '../lib/supabase'
import { money, type Client, type Invoice } from '../lib/types'

export default function InvoiceDetail() {
  const { id } = useParams()
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [client, setClient] = useState<Client | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('invoices')
      .select('*')
      .eq('id', Number(id))
      .single()
      .then(async ({ data }) => {
        setInvoice(data)
        if (data?.client_id) {
          const { data: c } = await supabase
            .from('clients')
            .select('*')
            .eq('id', data.client_id)
            .single()
          setClient(c)
        }
      })
  }, [id])

  if (!invoice) return <p className="text-slate-500">Loading…</p>

  const publicUrl = `${window.location.origin}/i/${invoice.public_token}`

  async function send() {
    const { error } = await supabase.functions.invoke('send-invoice', {
      body: { invoiceId: invoice!.id, to: client?.email },
    })
    setMessage(error ? `Could not send: ${error.message}` : `Sent to ${client?.email}`)
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-semibold">Invoice #{invoice.id}</h1>
        <StatusBadge status={invoice.status} />
      </div>
      <Card className="space-y-2 text-sm">
        <p>
          <span className="text-slate-500">Client:</span> {client?.name ?? '—'}
        </p>
        <p>
          <span className="text-slate-500">Description:</span> {invoice.description}
        </p>
        <p>
          <span className="text-slate-500">Amount:</span>{' '}
          <strong>{money(invoice.amount, invoice.currency)}</strong>
        </p>
        <p>
          <span className="text-slate-500">Due:</span> {invoice.due_date ?? '—'}
        </p>
        <p>
          <span className="text-slate-500">Public link:</span>{' '}
          <a className="text-indigo-600 underline" href={publicUrl}>
            {publicUrl}
          </a>
        </p>
        <div className="pt-2">
          <Button onClick={send} disabled={!client?.email}>
            Email to client
          </Button>
          {message && <p className="mt-2 text-slate-600">{message}</p>}
        </div>
      </Card>
      {invoice.payer_note && (
        <Card>
          <h2 className="mb-2 font-medium">Note from the client</h2>
          <Markdown text={invoice.payer_note} />
        </Card>
      )}
    </div>
  )
}
