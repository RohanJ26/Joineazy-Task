import { Link } from 'react-router-dom'

export function Button({ variant = 'primary', className = '', type = 'button', ...props }) {
  const styles = {
    primary: 'bg-moss text-white hover:bg-moss-dark',
    secondary: 'border border-line bg-card text-ink hover:bg-white',
    danger: 'border border-line bg-card text-clay hover:bg-orange-50',
    ghost: 'text-ink hover:bg-black/5',
  }
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-lg px-3.5 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
      {...props}
    />
  )
}

export function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
    </label>
  )
}

export const controlClass =
  'w-full rounded-lg border border-line bg-card px-3 py-2 text-ink outline-none placeholder:text-stone-400'

export function Alert({ children }) {
  if (!children) return null
  return <p className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-sm text-clay">{children}</p>
}

export function Loading() {
  return <p className="text-sm text-muted">Loading…</p>
}

export function ProgressBar({ confirmed, total, caption }) {
  if (!total) {
    return <p className="text-sm text-muted">No assignments yet</p>
  }
  const percent = Math.round((confirmed / total) * 100)
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span>{caption || `${confirmed} of ${total} confirmed`}</span>
        <span className="text-muted">{percent}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className="h-full rounded-full bg-moss" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

export function StatusPill({ confirmed, pastDue }) {
  if (confirmed) {
    return <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-moss-dark">Confirmed</span>
  }
  if (pastDue) {
    return <span className="rounded-full bg-orange-100 px-2.5 py-1 text-xs font-medium text-clay">Past due</span>
  }
  return <span className="rounded-full bg-stone-200/70 px-2.5 py-1 text-xs font-medium text-stone-700">Pending</span>
}

export function PageTitle({ title, lede, action }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-serif text-3xl font-medium tracking-tight">{title}</h1>
        {lede ? <p className="mt-2 max-w-2xl text-muted">{lede}</p> : null}
      </div>
      {action}
    </div>
  )
}

export function Panel({ className = '', children }) {
  return <section className={`rounded-2xl border border-line bg-card p-5 ${className}`}>{children}</section>
}

export function TextLink({ to, children }) {
  return (
    <Link to={to} className="font-medium text-moss-dark underline decoration-moss/40 underline-offset-4 hover:decoration-moss">
      {children}
    </Link>
  )
}
