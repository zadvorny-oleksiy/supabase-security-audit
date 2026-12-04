import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import { DemoBanner } from '../components/Layout'
import { Button, Card, ErrorText, Field, Input } from '../components/ui'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

export default function Login() {
  const { session } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [checkEmail, setCheckEmail] = useState(false)

  if (session) return <Navigate to="/" replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      setBusy(false)
      if (error) setError(error.message)
      return
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName }, emailRedirectTo: window.location.origin },
    })
    setBusy(false)
    if (error) return setError(error.message)
    // Email confirmation is on: no session until the link in the email is opened.
    if (!data.session) setCheckEmail(true)
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <DemoBanner />
      <div className="mx-auto mt-16 max-w-sm px-4">
        <h1 className="mb-1 text-2xl font-semibold text-indigo-700">Clientdesk</h1>
        <p className="mb-6 text-sm text-slate-500">Clients, projects and invoices in one place.</p>
        <Card>
          {checkEmail && (
            <p className="mb-4 rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">
              Check your inbox: open the confirmation link, then sign in.
            </p>
          )}
          <form onSubmit={submit} className="space-y-4">
            {mode === 'signup' && (
              <Field label="Full name">
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </Field>
            )}
            <Field label="Email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Field>
            <Field label="Password">
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={mode === 'signup' ? 10 : undefined}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              />
              {mode === 'signup' && (
                <span className="mt-1 block text-xs text-slate-500">
                  At least 10 characters, with lowercase, uppercase letters and digits.
                </span>
              )}
            </Field>
            <ErrorText message={error} />
            <Button type="submit" disabled={busy} className="w-full">
              {mode === 'signin' ? 'Sign in' : 'Create account'}
            </Button>
          </form>
          <button
            className="mt-4 text-sm text-indigo-600"
            onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
          >
            {mode === 'signin' ? 'No account? Sign up' : 'Have an account? Sign in'}
          </button>
        </Card>
      </div>
    </div>
  )
}
