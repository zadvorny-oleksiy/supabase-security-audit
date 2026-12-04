import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Button, Card, ErrorText, Field, Input, StatusBadge } from '../components/ui'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { money, type Client, type Invoice } from '../lib/types'

export default function Invoices() {
  const { session } = useAuth()
  const userId = session!.user.id
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [form, setForm] = useState({ client_id: '', description: '', amount: '', due_date: '' })
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const { data } = await supabase
      .from('invoices')
      .select('*')
      .eq('owner_id', userId)
      .order('id', { ascending: false })
    setInvoices(data ?? [])
  }

  useEffect(() => {
    void load()
    supabase
      .from('clients')
      .select('*')
      .eq('owner_id', userId)
      .then(({ data }) => setClients(data ?? []))
  }, [])

  async function add(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from('invoices').insert({
      owner_id: userId,
      client_id: form.client_id || null,
      description: form.description,
      amount: Number(form.amount),
      due_date: form.due_date || null,
      status: 'sent',
    })
    if (error) return setError(error.message)
    setForm({ client_id: '', description: '', amount: '', due_date: '' })
    setError(null)
    void load()
  }

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <Card className="md:col-span-2">
        <h1 className="mb-4 text-xl font-semibold">Invoices</h1>
        <ul className="divide-y divide-slate-100">
          {invoices.map((inv) => (
            <li key={inv.id} className="flex items-center justify-between py-2 text-sm">
              <Link to={`/invoices/${inv.id}`} className="text-indigo-600">
                #{inv.id} {inv.description}
              </Link>
              <span className="flex items-center gap-3">
                {money(inv.amount, inv.currency)} <StatusBadge status={inv.status} />
              </span>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="mb-4 font-medium">New invoice</h2>
        <form onSubmit={add} className="space-y-3">
          <Field label="Client">
            <select
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              value={form.client_id}
              onChange={(e) => setForm({ ...form, client_id: e.target.value })}
            >
              <option value="">Select a client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Description">
            <Input
              required
              maxLength={500}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <Field label="Amount (USD)">
            <Input
              type="number"
              required
              min="0.01"
              max="1000000"
              step="0.01"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </Field>
          <Field label="Due date">
            <Input
              type="date"
              value={form.due_date}
              onChange={(e) => setForm({ ...form, due_date: e.target.value })}
            />
          </Field>
          <ErrorText message={error} />
          <Button type="submit">Create invoice</Button>
        </form>
      </Card>
    </div>
  )
}
