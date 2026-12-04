export type Profile = { id: string; full_name: string; email: string; role: string }
export type Client = { id: string; owner_id: string; name: string; email: string; company: string }
export type ClientOverview = Client & {
  invoice_count: number
  paid_total: number
  open_total: number
}
export type Project = {
  id: string
  owner_id: string
  client_id: string | null
  title: string
  notes: string
  status: string
  created_at: string
}
export type Invoice = {
  id: number
  owner_id: string
  client_id: string | null
  project_id: string | null
  description: string
  amount: number
  currency: string
  status: 'draft' | 'sent' | 'paid'
  due_date: string | null
  payer_note: string | null
  paid_at: string | null
  public_token: string
  created_at: string
}

export type PublicInvoice = Pick<
  Invoice,
  'id' | 'description' | 'amount' | 'currency' | 'status' | 'due_date'
> & { freelancer_name: string }

export const money = (amount: number, currency = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(Number(amount))
