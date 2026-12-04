import type { User } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { Card } from '../components/ui'
import { supabase } from '../lib/supabase'
import { supabaseAdmin } from '../lib/supabaseAdmin'
import { money } from '../lib/types'

type Row = {
  user_id: string
  full_name: string
  email: string
  role: string
  invoice_count: number
  paid_total: number
}

export default function Admin() {
  const [rows, setRows] = useState<Row[]>([])
  const [users, setUsers] = useState<User[]>([])

  useEffect(() => {
    supabase.rpc('admin_platform_stats').then(({ data }) => setRows(data ?? []))
    supabaseAdmin.auth.admin.listUsers().then(({ data }) => setUsers(data?.users ?? []))
  }, [])

  const lastSignIn = (id: string) =>
    users
      .find((u) => u.id === id)
      ?.last_sign_in_at?.slice(0, 16)
      .replace('T', ' ') ?? '—'

  return (
    <Card>
      <h1 className="mb-4 text-xl font-semibold">Admin · Users</h1>
      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase text-slate-500">
          <tr>
            <th className="py-2">User</th>
            <th>Role</th>
            <th>Invoices</th>
            <th>Revenue</th>
            <th>Last sign-in</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => (
            <tr key={r.user_id}>
              <td className="py-2">
                <div className="font-medium">{r.full_name}</div>
                <div className="text-xs text-slate-500">{r.email}</div>
              </td>
              <td>{r.role}</td>
              <td>{r.invoice_count}</td>
              <td>{money(r.paid_total)}</td>
              <td>{lastSignIn(r.user_id)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}
