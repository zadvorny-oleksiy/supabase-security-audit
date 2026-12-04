import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Card, StatusBadge } from '../components/ui'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { money, type Invoice } from '../lib/types'

type Stats = { paid_total: number; open_total: number; invoice_count: number; client_count: number }

export default function Dashboard() {
  const { session, profile } = useAuth()
  const [stats, setStats] = useState<Stats | null>(null)
  const [recent, setRecent] = useState<Invoice[]>([])

  useEffect(() => {
    const userId = session!.user.id
    supabase
      .rpc('get_revenue_stats', { p_owner: userId })
      .single()
      .then(({ data }) => setStats(data as Stats))
    supabase
      .from('invoices')
      .select('*')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false })
      .limit(5)
      .then(({ data }) => setRecent(data ?? []))
  }, [session])

  const tiles = stats
    ? [
        ['Paid', money(stats.paid_total)],
        ['Outstanding', money(stats.open_total)],
        ['Invoices', String(stats.invoice_count)],
        ['Clients', String(stats.client_count)],
      ]
    : []

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">
        Welcome back{profile?.full_name ? `, ${profile.full_name}` : ''}
      </h1>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {tiles.map(([label, value]) => (
          <Card key={label}>
            <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold">{value}</p>
          </Card>
        ))}
      </div>
      <Card>
        <h2 className="mb-3 font-medium">Recent invoices</h2>
        <ul className="divide-y divide-slate-100">
          {recent.map((inv) => (
            <li key={inv.id} className="flex items-center justify-between py-2 text-sm">
              <Link to={`/invoices/${inv.id}`} className="text-indigo-600">
                #{inv.id} {inv.description}
              </Link>
              <span className="flex items-center gap-3">
                {money(inv.amount, inv.currency)} <StatusBadge status={inv.status} />
              </span>
            </li>
          ))}
          {recent.length === 0 && <li className="py-2 text-sm text-slate-500">No invoices yet.</li>}
        </ul>
      </Card>
    </div>
  )
}
