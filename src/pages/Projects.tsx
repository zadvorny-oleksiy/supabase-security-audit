import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Button, Card, ErrorText, Field, Input } from '../components/ui'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import type { Client, Project } from '../lib/types'

export default function Projects() {
  const { session } = useAuth()
  const userId = session!.user.id
  const [projects, setProjects] = useState<Project[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [title, setTitle] = useState('')
  const [clientId, setClientId] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const { data } = await supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false })
    setProjects(data ?? [])
  }

  useEffect(() => {
    void load()
    supabase
      .from('clients')
      .select('*')
      .eq('owner_id', userId)
      .then(({ data }) => setClients(data ?? []))
  }, [userId])

  async function add(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from('projects').insert({ title, client_id: clientId || null })
    if (error) return setError(error.message)
    setTitle('')
    setError(null)
    void load()
  }

  const clientName = (id: string | null) => clients.find((c) => c.id === id)?.name ?? '—'

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <Card className="md:col-span-2">
        <h1 className="mb-4 text-xl font-semibold">Projects</h1>
        <ul className="divide-y divide-slate-100">
          {projects.map((p) => (
            <li key={p.id} className="flex justify-between py-2 text-sm">
              <Link to={`/projects/${p.id}`} className="font-medium text-indigo-600">
                {p.title}
              </Link>
              <span className="text-slate-500">{clientName(p.client_id)}</span>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="mb-4 font-medium">New project</h2>
        <form onSubmit={add} className="space-y-3">
          <Field label="Title">
            <Input
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field label="Client">
            <select
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
            >
              <option value="">No client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <ErrorText message={error} />
          <Button type="submit">Create project</Button>
        </form>
      </Card>
    </div>
  )
}
