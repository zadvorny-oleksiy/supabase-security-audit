/**
 * Supabase quick check: a first look at a Supabase app from the outside, as an anonymous visitor.
 *
 *   node audit-kit/quick-check.ts --site https://app.example.com --i-have-permission
 *   node audit-kit/quick-check.ts --url https://<ref>.supabase.co --key <anon or publishable key> \
 *     --tables clients,orders --i-have-permission
 *
 * What it does (read-only, about 30 seconds):
 *   1. Downloads the site's JavaScript and looks for Supabase keys. A service_role / secret key there is critical.
 *   2. Collects the tables, storage buckets, database functions and Edge Functions the frontend uses.
 *   3. With the public key only, counts how many rows of each table a visitor can read, and which buckets a
 *      visitor can list. It prints column names, never values.
 *   4. Reads the public auth settings (sign-up open, email confirmation).
 *
 * What it never does: write, delete, call database functions or Edge Functions, or use a secret key it finds.
 * Use it only on apps you own or have the owner's written permission to test.
 *
 * It is not an audit. It cannot see logic flaws (users editing their own role, guessable links, functions that
 * trust input), which were 10 of the 15 findings in the Clientdesk audit. Those need signed-in tests with
 * several roles: see CHECKLIST.md.
 */

type Level = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'INFO' | 'OK'
type Result = { level: Level; area: string; message: string }

const args = parseArgs(process.argv.slice(2))
if (!args['i-have-permission']) {
  console.error(
    'Run this only on an app you own or have written permission to test, and add --i-have-permission.\n' +
      'Usage: node audit-kit/quick-check.ts --site <url> [--url <supabase url> --key <public key>]\n' +
      '       [--tables a,b] [--buckets a,b] [--json] --i-have-permission',
  )
  process.exit(2)
}

const results: Result[] = []
const add = (level: Level, area: string, message: string) => results.push({ level, area, message })

// --- 1. The site's JavaScript
let bundle = ''
if (typeof args.site === 'string') bundle = await downloadBundle(args.site)

const found = {
  urls: unique(match(bundle, /https:\/\/[a-z0-9]{20}\.supabase\.co/g)),
  jwts: unique(match(bundle, /eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g)),
  publishable: unique(match(bundle, /sb_publishable_[\w-]+/g)),
  secret: unique(match(bundle, /sb_secret_[\w-]+/g)),
  buckets: unique(match(bundle, /\.storage\s*\.from\(\s*["'`]([\w.-]+)["'`]/g, 1)),
  rpcs: unique(match(bundle, /\.rpc\(\s*["'`](\w+)["'`]/g, 1)),
  functions: unique(match(bundle, /\.functions\s*\.invoke\(\s*["'`]([\w-]+)["'`]/g, 1)),
}
const fromCalls = unique(match(bundle, /\.from\(\s*["'`]([\w-]+)["'`]/g, 1))
let tables = fromCalls.filter((name) => !found.buckets.includes(name))

let publicKey = typeof args.key === 'string' ? args.key : ''
for (const jwt of found.jwts) {
  const role = jwtRole(jwt)
  if (role === 'service_role') {
    add(
      'CRITICAL',
      'keys',
      'service_role key in the website code: anyone can read and change all data. Rotate it now.',
    )
  } else if (role === 'anon' && !publicKey) publicKey = jwt
}
if (found.secret.length) {
  add(
    'CRITICAL',
    'keys',
    'Secret API key (sb_secret_…) in the website code: anyone has full access. Rotate it now.',
  )
}
if (!publicKey && found.publishable[0]) publicKey = found.publishable[0]
if (typeof args.site === 'string' && !results.some((r) => r.area === 'keys')) {
  add('OK', 'keys', 'No service_role or secret key in the website code.')
}

const apiUrl = (typeof args.url === 'string' ? args.url : (found.urls[0] ?? '')).replace(/\/$/, '')
if (!apiUrl || !publicKey) {
  console.error('Could not find the Supabase URL or public key. Pass --url and --key.')
  process.exit(2)
}
const headers = { apikey: publicKey, Authorization: `Bearer ${publicKey}` }

// The legacy anon key can read the API schema, which lists every exposed table and function.
const schema = await fetch(`${apiUrl}/rest/v1/`, { headers }).catch(() => null)
if (schema?.ok) {
  const paths = Object.keys(((await schema.json()) as { paths?: object }).paths ?? {})
  tables = unique([...tables, ...paths.filter((p) => /^\/\w+$/.test(p)).map((p) => p.slice(1))])
  found.rpcs = unique([
    ...found.rpcs,
    ...paths.filter((p) => p.startsWith('/rpc/')).map((p) => p.slice(5)),
  ])
  add(
    'INFO',
    'schema',
    'The API schema (all exposed tables and functions) is readable with the public key.',
  )
}
if (typeof args.tables === 'string') tables = unique([...tables, ...args.tables.split(',')])
if (typeof args.buckets === 'string')
  found.buckets = unique([...found.buckets, ...args.buckets.split(',')])

// --- 2. Tables: what can a visitor read?
for (const table of tables) {
  const res = await fetch(`${apiUrl}/rest/v1/${encodeURIComponent(table)}?select=*`, {
    headers: { ...headers, Prefer: 'count=exact', 'Range-Unit': 'items', Range: '0-0' },
  })
  if (res.status === 404) continue
  if (!res.ok) {
    add('OK', `table ${table}`, `closed to visitors (HTTP ${res.status}).`)
    continue
  }
  const total = Number(res.headers.get('content-range')?.split('/')[1] ?? 0)
  const columns = Object.keys(((await res.json()) as object[])[0] ?? {})
  if (total > 0) {
    const sensitive = columns.filter((c) =>
      /email|phone|role|address|amount|token|password|secret/i.test(c),
    )
    add(
      sensitive.length ? 'CRITICAL' : 'HIGH',
      `table ${table}`,
      `${total} rows readable without signing in. Columns: ${columns.join(', ')}.`,
    )
  } else {
    add('OK', `table ${table}`, 'visitors see 0 rows (RLS filters them, or the table is empty).')
  }
}

// --- 3. Storage buckets: can a visitor list files?
const listed = await fetch(`${apiUrl}/storage/v1/bucket`, { headers }).catch(() => null)
if (listed?.ok) {
  const names = ((await listed.json()) as { name: string }[]).map((b) => b.name)
  if (names.length) add('MEDIUM', 'storage', `Visitors can list all buckets: ${names.join(', ')}.`)
  found.buckets = unique([...found.buckets, ...names])
}
for (const bucket of found.buckets) {
  const res = await fetch(`${apiUrl}/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefix: '', limit: 100 }),
  })
  const items = res.ok ? ((await res.json()) as unknown[]) : []
  // On its public URL a private bucket answers "bucket not found", a public one "object not found".
  // A made-up bucket name is the control: some Storage versions (e.g. local) answer the same for all.
  const control = await publicUrlError(`quick-check-${Date.now()}`)
  const isPublic =
    control === 'NoSuchBucket' ? (await publicUrlError(bucket)) !== 'NoSuchBucket' : undefined
  if (items.length) {
    add(
      'HIGH',
      `bucket ${bucket}`,
      `${items.length}+ files or folders listable without signing in.`,
    )
  } else if (isPublic) {
    add('MEDIUM', `bucket ${bucket}`, 'public: anyone with a file name can download the file.')
  } else if (isPublic === false) {
    add('OK', `bucket ${bucket}`, 'private, and visitors cannot list files.')
  } else {
    add(
      'INFO',
      `bucket ${bucket}`,
      'visitors cannot list files; public or not is unclear here, check the dashboard.',
    )
  }
}

async function publicUrlError(bucket: string) {
  const res = await fetch(
    `${apiUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/quick-check`,
  )
  return ((await res.json().catch(() => ({}))) as { code?: string }).code
}

// --- 4. Auth settings that are public anyway
const auth = await fetch(`${apiUrl}/auth/v1/settings`, { headers }).catch(() => null)
if (auth?.ok) {
  const s = (await auth.json()) as { disable_signup?: boolean; mailer_autoconfirm?: boolean }
  if (!s.disable_signup && s.mailer_autoconfirm) {
    add(
      'MEDIUM',
      'auth',
      'Anyone can sign up without confirming the email: easy throwaway accounts.',
    )
  } else
    add(
      'OK',
      'auth',
      s.disable_signup ? 'Sign-up is closed.' : 'Sign-up requires email confirmation.',
    )
}

if (/\.storage\s*\.from\(/.test(bundle) && !found.buckets.length) {
  add(
    'INFO',
    'storage',
    'The app uses Storage, but the bucket names are not in plain text. Pass --buckets.',
  )
}

// --- 5. Not called on purpose: list them for the manual part
if (found.rpcs.length) {
  add(
    'INFO',
    'functions',
    `Database functions the app calls (check by hand): ${found.rpcs.join(', ')}.`,
  )
}
if (found.functions.length) {
  add(
    'INFO',
    'edge functions',
    `Edge Functions the app calls (check by hand): ${found.functions.join(', ')}.`,
  )
}

// --- Report
const order: Level[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'INFO', 'OK']
results.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level))
if (args.json) console.log(JSON.stringify({ apiUrl, results }, null, 2))
else {
  console.log(`Supabase quick check: ${apiUrl}\n`)
  for (const r of results) console.log(`${r.level.padEnd(8)}  ${r.area.padEnd(22)}  ${r.message}`)
  const problems = results.filter((r) => ['CRITICAL', 'HIGH', 'MEDIUM'].includes(r.level)).length
  console.log(
    `\n${problems} problem(s) visible from the outside. Logic flaws need a full audit with signed-in roles.`,
  )
}
process.exit(results.some((r) => r.level === 'CRITICAL' || r.level === 'HIGH') ? 1 : 0)

// --- helpers
function parseArgs(argv: string[]) {
  const out: Record<string, string | boolean> = {}
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i].replace(/^--/, '')
    const next = argv[i + 1]
    if (next && !next.startsWith('--')) out[name] = argv[++i]
    else out[name] = true
  }
  return out
}

async function downloadBundle(site: string) {
  const base = new URL(site)
  const html = await (await fetch(base)).text()
  const queue = match(html, /<script[^>]+src=["']([^"']+\.js)["']/g, 1).map(
    (src) => new URL(src, base).href,
  )
  const seen = new Set<string>()
  let code = ''
  while (queue.length && seen.size < 60) {
    const url = queue.shift()!
    if (seen.has(url) || new URL(url).origin !== base.origin) continue
    seen.add(url)
    const js = await (await fetch(url)).text()
    code += `\n${js}`
    for (const chunk of match(js, /["'`]((?:\.{0,2}\/)?(?:assets\/)?[\w.-]+\.js)["'`]/g, 1)) {
      queue.push(new URL(chunk, url).href)
    }
  }
  return code
}

function match(text: string, re: RegExp, group = 0) {
  return [...text.matchAll(re)].map((m) => m[group])
}

function unique(list: string[]) {
  return [...new Set(list.filter(Boolean))]
}

function jwtRole(jwt: string) {
  try {
    return (JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString()) as { role?: string })
      .role
  } catch {
    return undefined
  }
}
