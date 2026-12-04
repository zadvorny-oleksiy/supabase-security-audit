import { useEffect, useState } from 'react'
import { Card } from '../components/ui'
import { supabase } from '../lib/supabase'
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

  useEffect(() => {
    supabase.rpc('admin_platform_stats').then(({ data }) => setRows(data ?? []))
  }, [])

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
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}
