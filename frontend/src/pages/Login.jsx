import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { Alert, Button, Field, controlClass } from '../components/ui'

const demos = [
  { label: 'Teacher', email: 'teacher@joineazy.dev', password: 'teacher123' },
  { label: 'Asha', email: 'asha@joineazy.dev', password: 'student123' },
  { label: 'Dev', email: 'dev@joineazy.dev', password: 'student123' },
]

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const next = await login(form)
      navigate(next.role === 'admin' ? '/admin' : '/')
    } catch (err) {
      setError(err.message)
      setPending(false)
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      lede="Students manage groups and confirm submissions. Teachers share assignments and follow progress."
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email">
          <input className={controlClass} name="email" type="email" autoComplete="username" value={form.email} onChange={update} required />
        </Field>
        <Field label="Password">
          <input className={controlClass} name="password" type="password" autoComplete="current-password" value={form.password} onChange={update} required />
        </Field>
        <Alert>{error}</Alert>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      <div className="mt-6">
        <p className="text-sm text-muted">Demo accounts</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {demos.map((demo) => (
            <button
              key={demo.email}
              type="button"
              className="rounded-full border border-line bg-paper px-3 py-1 text-sm"
              onClick={() => setForm({ email: demo.email, password: demo.password })}
            >
              {demo.label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-6 text-sm text-muted">
        New student? <Link className="font-medium text-moss-dark" to="/register">Create an account</Link>
      </p>
    </AuthLayout>
  )
}

export function RegisterPage() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', studentId: '', password: '' })
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      await register(form)
      navigate('/')
    } catch (err) {
      setError(err.message)
      setPending(false)
    }
  }

  return (
    <AuthLayout title="Create a student account" lede="Use the student ID your classmates will use when they add you to a group.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name">
          <input className={controlClass} name="name" value={form.name} onChange={update} required minLength={2} />
        </Field>
        <Field label="Email">
          <input className={controlClass} name="email" type="email" value={form.email} onChange={update} required />
        </Field>
        <Field label="Student ID">
          <input className={controlClass} name="studentId" value={form.studentId} onChange={update} required minLength={2} />
        </Field>
        <Field label="Password">
          <input className={controlClass} name="password" type="password" autoComplete="new-password" value={form.password} onChange={update} required minLength={8} />
        </Field>
        <Alert>{error}</Alert>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted">
        Already registered? <Link className="font-medium text-moss-dark" to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  )
}

function AuthLayout({ title, lede, children }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-5xl items-center px-4 py-12">
      <div className="grid w-full gap-10 md:grid-cols-[1.1fr_0.9fr] md:items-center">
        <div>
          <p className="text-sm font-medium tracking-wide text-moss-dark">Joineazy</p>
          <h1 className="mt-3 max-w-md font-serif text-4xl leading-tight sm:text-5xl">{title}</h1>
          <p className="mt-4 max-w-md text-lg text-muted">{lede}</p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-6">{children}</div>
      </div>
    </div>
  )
}
