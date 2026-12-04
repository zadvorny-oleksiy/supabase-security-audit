import { useEffect, useState, type FormEvent } from 'react'
import { Button, Card, ErrorText, Field, Input } from '../components/ui'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { money, type ClientOverview } from '../lib/types'

export default function Clients() {
  const { session } = useAuth()
  const userId = session!.user.id
  const [clients, setClients] = useState<ClientOverview[]>([])
  const [form, setForm] = useState({ name: '', email: '', company: '' })
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const { data } = await supabase
      .from('client_overview')
      .select('*')
      .eq('owner_id', userId)
      .order('name')
    setClients(data ?? [])
  }

  useEffect(() => {
    void load()
  }, [])

  async function add(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from('clients').insert(form)
    if (error) return setError(error.message)
    setForm({ name: '', email: '', company: '' })
    setError(null)
    void load()
  }

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <Card className="md:col-span-2">
        <h1 className="mb-4 text-xl font-semibold">Clients</h1>
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2">Name</th>
              <th>Company</th>
              <th>Invoices</th>
              <th>Paid</th>
              <th>Open</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {clients.map((c) => (
              <tr key={c.id}>
                <td className="py-2">
                  <div className="font-medium">{c.name}</div>
                  <div className="text-xs text-slate-500">{c.email}</div>
                </td>
                <td>{c.company}</td>
                <td>{c.invoice_count}</td>
                <td>{money(c.paid_total)}</td>
                <td>{money(c.open_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card>
        <h2 className="mb-4 font-medium">New client</h2>
        <form onSubmit={add} className="space-y-3">
          <Field label="Name">
            <Input
              required
              maxLength={200}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          <Field label="Email">
            <Input
              type="email"
              maxLength={320}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </Field>
          <Field label="Company">
            <Input
              maxLength={200}
              value={form.company}
              onChange={(e) => setForm({ ...form, company: e.target.value })}
            />
          </Field>
          <ErrorText message={error} />
          <Button type="submit">Add client</Button>
        </form>
      </Card>
    </div>
  )
}
