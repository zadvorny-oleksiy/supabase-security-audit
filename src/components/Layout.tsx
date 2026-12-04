import { NavLink, Navigate, Outlet } from 'react-router'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

export function DemoBanner() {
  return (
    <div className="bg-amber-50 px-4 py-2 text-center text-xs text-amber-900">
      Clientdesk is a training app for a security audit demo. Do not enter real data.
    </div>
  )
}

export function Layout() {
  const { session, profile, loading } = useAuth()
  if (loading) return <p className="p-8 text-slate-500">Loading…</p>
  if (!session) return <Navigate to="/login" replace />

  const links = [
    ['/', 'Dashboard'],
    ['/clients', 'Clients'],
    ['/projects', 'Projects'],
    ['/invoices', 'Invoices'],
    ['/profile', 'Profile'],
  ]
  if (profile?.role === 'admin') links.push(['/admin', 'Admin'])

  return (
    <div className="min-h-screen bg-slate-50">
      <DemoBanner />
      <header className="border-b border-slate-200 bg-white">
        <nav className="mx-auto flex max-w-5xl items-center gap-5 px-4 py-3 text-sm">
          <span className="font-semibold text-indigo-700">Clientdesk</span>
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                isActive ? 'font-medium text-slate-900' : 'text-slate-500 hover:text-slate-900'
              }
            >
              {label}
            </NavLink>
          ))}
          <button
            className="ml-auto text-slate-500 hover:text-slate-900"
            onClick={() => supabase.auth.signOut()}
          >
            Sign out
          </button>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}
