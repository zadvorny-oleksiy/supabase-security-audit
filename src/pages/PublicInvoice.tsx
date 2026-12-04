import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { DemoBanner } from '../components/Layout'
import { Button, Card, Field, StatusBadge, Textarea } from '../components/ui'
import { supabase } from '../lib/supabase'
import { money, type PublicInvoice as PublicInvoiceRow } from '../lib/types'

export default function PublicInvoice() {
  const { token } = useParams()
  const [invoice, setInvoice] = useState<PublicInvoiceRow | null>(null)
  const [note, setNote] = useState('')
  const [notFound, setNotFound] = useState(false)

  async function load() {
    const { data } = await supabase.rpc('get_public_invoice', { p_token: token! })
    const row = data?.[0] ?? null
    if (!row) setNotFound(true)
    setInvoice(row)
  }

  useEffect(() => {
    void load()
  }, [token])

  async function markPaid() {
    await supabase.rpc('mark_invoice_paid', { p_token: token!, p_note: note || null })
    void load()
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <DemoBanner />
      <div className="mx-auto mt-12 max-w-md px-4">
        {notFound && <p className="text-slate-500">Invoice not found.</p>}
        {invoice && (
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h1 className="text-lg font-semibold">Invoice #{invoice.id}</h1>
              <StatusBadge status={invoice.status} />
            </div>
            <p className="text-sm text-slate-600">
              {invoice.description} · from {invoice.freelancer_name}
            </p>
            <p className="text-3xl font-semibold">{money(invoice.amount, invoice.currency)}</p>
            {invoice.due_date && <p className="text-sm text-slate-500">Due {invoice.due_date}</p>}
            {invoice.status !== 'paid' ? (
              <>
                <Field label="Note for the freelancer (optional, Markdown)">
                  <Textarea
                    rows={3}
                    maxLength={2000}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </Field>
                <Button onClick={markPaid} className="w-full">
                  I have paid this invoice
                </Button>
              </>
            ) : (
              <p className="text-sm text-emerald-700">Thank you, this invoice is paid.</p>
            )}
          </Card>
        )}
      </div>
    </div>
  )
}
