// Shared setup for the exploit scripts. Every exploit runs against the LOCAL stack by default.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Well-known default keys of the local Supabase CLI stack (public, not secrets).
const LOCAL_ANON =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0'
const LOCAL_SERVICE =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU'

export const API_URL = process.env.AUDIT_API_URL ?? 'http://127.0.0.1:56321'
export const ANON_KEY = process.env.AUDIT_ANON_KEY ?? LOCAL_ANON
// The auditor's own key: used only to set up preconditions, verify effects and clean up.
export const SERVICE_KEY = process.env.AUDIT_SERVICE_KEY ?? LOCAL_SERVICE
export const APP_URL = process.env.AUDIT_APP_URL ?? 'http://localhost:5173'

const host = new URL(API_URL).hostname
if (!['127.0.0.1', 'localhost'].includes(host) && process.env.AUDIT_ALLOW_HOST !== host) {
  throw new Error(
    `Refusing to attack ${host}. Exploits run only against the local stack or a project you own ` +
      `(set AUDIT_ALLOW_HOST=${host} to confirm).`,
  )
}

export const ALICE = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'alice@clientdesk.test',
  password: process.env.AUDIT_ALICE_PASSWORD ?? 'alice-demo-pass',
  projectId: 'a2000000-0000-4000-8000-000000000001',
}
export const BOB = {
  id: '22222222-2222-4222-8222-222222222222',
  email: 'bob@clientdesk.test',
  password: process.env.AUDIT_BOB_PASSWORD ?? 'bob-demo-pass',
}

const options = { auth: { persistSession: false, autoRefreshToken: false } }

export const anon = () => createClient(API_URL, ANON_KEY, options)
export const service = () => createClient(API_URL, SERVICE_KEY, options)

export async function signIn(user: { email: string; password: string }): Promise<SupabaseClient> {
  const client = anon()
  const { error } = await client.auth.signInWithPassword(user)
  if (error) throw new Error(`Sign-in failed for ${user.email}: ${error.message}`)
  return client
}

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low'

export type Finding = {
  id: string
  title: string
  severity: Severity
  /** true = the attack worked, false = blocked, null = could not run (precondition missing) */
  exploited: boolean | null
  evidence: string
}

export type Exploit = () => Promise<Finding>

export function decodeJwt(token: string): Record<string, unknown> | null {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'))
  } catch {
    return null
  }
}

export const JWT_RE = /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g
