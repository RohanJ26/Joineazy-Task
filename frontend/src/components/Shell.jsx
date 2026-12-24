import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Check, LayoutDashboard, ListChecks, LogOut, Menu, Plus, X } from 'lucide-react'
import { useAuth } from '../auth'
import { Avatar, Button, cn } from './ui'

export function BrandMark({ className = '' }) {
  return (
    <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand text-white shadow-sm', className)}>
      <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
    </span>
  )
}

export function Shell() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  const isAdmin = user.role === 'admin'
  const home = isAdmin ? '/admin' : '/'
  const nav = isAdmin
    ? [
        { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/admin/assignments', label: 'Assignments', icon: ListChecks },
      ]
    : [
        { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/assignments', label: 'Assignments', icon: ListChecks },
      ]

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur md:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-xl border border-line p-2 text-ink"
          aria-label="Open navigation"
          aria-expanded={open}
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <Link to={home} className="flex items-center gap-2.5">
          <BrandMark className="h-8 w-8 rounded-lg" />
          <span className="font-display text-lg font-semibold tracking-tight">Joineazy</span>
        </Link>
      </header>

      {open ? (
        <div
          className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-sm md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-line bg-surface px-4 py-5 transition-transform duration-300 md:w-64 md:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center justify-between px-2">
          <Link to={home} className="flex items-center gap-2.5">
            <BrandMark />
            <span className="font-display text-xl font-semibold tracking-tight">Joineazy</span>
          </Link>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-1.5 text-muted hover:bg-ink/5 md:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-1 px-2 text-xs text-muted">{isAdmin ? 'Professor workspace' : 'Student workspace'}</p>

        <nav className="mt-6 flex flex-col gap-1" aria-label="Main">
          {nav.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-brand-soft text-brand-dark'
                      : 'text-muted hover:bg-ink/[0.04] hover:text-ink'
                  )
                }
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </NavLink>
            )
          })}
        </nav>

        {isAdmin ? (
          <Button as={Link} to="/admin/assignments/new" icon={Plus} className="mt-4 w-full">
            New assignment
          </Button>
        ) : null}

        <div className="mt-auto rounded-2xl border border-line bg-canvas p-3">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
              <p className="truncate text-xs text-muted">
                {isAdmin ? 'Professor' : `Student · ${user.studentId}`}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" icon={LogOut} className="mt-2 w-full justify-start" onClick={logout}>
            Log out
          </Button>
        </div>
      </aside>

      <div className="md:pl-64">
        <main className="mx-auto w-full max-w-6xl px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
