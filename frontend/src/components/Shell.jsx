import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth'

export function Shell() {
  const { user, logout } = useAuth()
  const home = user.role === 'admin' ? '/admin' : '/'
  const links =
    user.role === 'admin'
      ? [
          { to: '/admin', label: 'Overview', end: true },
          { to: '/admin/groups', label: 'Groups' },
          { to: '/admin/assignments/new', label: 'New assignment' },
        ]
      : [{ to: '/', label: 'Your work', end: true }]

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4">
          <Link to={home} className="font-serif text-xl tracking-tight">
            Joineazy
          </Link>
          <nav className="flex flex-1 gap-1">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm ${isActive ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <div className="text-right">
              <div className="font-medium">{user.name}</div>
              <div className="text-muted">{user.role === 'admin' ? 'Teacher' : user.studentId}</div>
            </div>
            <button type="button" onClick={logout} className="rounded-lg px-2 py-1 text-muted hover:text-ink">
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}
