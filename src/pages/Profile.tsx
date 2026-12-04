import { useEffect, useState, type FormEvent } from 'react'
import { Button, Card, Field, Input } from '../components/ui'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

export default function Profile() {
  const { session, profile, refreshProfile } = useAuth()
  const [fullName, setFullName] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => setFullName(profile?.full_name ?? ''), [profile])

  async function save(e: FormEvent) {
    e.preventDefault()
    await supabase.from('profiles').update({ full_name: fullName }).eq('id', session!.user.id)
    await refreshProfile()
    setSaved(true)
  }

  return (
    <Card className="max-w-md">
      <h1 className="mb-4 text-xl font-semibold">Profile</h1>
      <form onSubmit={save} className="space-y-3">
        <Field label="Email">
          <Input value={session?.user.email ?? ''} disabled />
        </Field>
        <Field label="Full name">
          <Input maxLength={200} value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Button type="submit">Save</Button>
        {saved && <p className="text-sm text-emerald-700">Saved.</p>}
      </form>
    </Card>
  )
}
