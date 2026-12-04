// Shared setup for the exploit scripts. Every exploit runs against the LOCAL stack by default.
import { execFileSync } from 'node:child_process'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Keys come from the environment, or from the running local stack (`supabase status`).
// Nothing is hard-coded: the local JWT secret was rotated after F15.
function localKeys(): { anon: string; service: string } {
  if (process.env.AUDIT_ANON_KEY && process.env.AUDIT_SERVICE_KEY) {
    return { anon: process.env.AUDIT_ANON_KEY, service: process.env.AUDIT_SERVICE_KEY }
  }
  const status = JSON.parse(
    execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }),
  )
  return { anon: status.ANON_KEY, service: status.SERVICE_ROLE_KEY }
}

const keys = localKeys()
export const API_URL = process.env.AUDIT_API_URL ?? 'http://127.0.0.1:56321'
export const ANON_KEY = keys.anon
// The auditor's own key: used only to set up preconditions, verify effects and clean up.
export const SERVICE_KEY = keys.service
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
