import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Check, Eye, EyeOff, GraduationCap, UserRound } from 'lucide-react'
import { useAuth } from '../auth'
import { BrandMark } from '../components/Shell'
import { Alert, Badge, Button, Field, Input, ProgressBar } from '../components/ui'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validateLogin(values) {
  const errors = {}
  if (!values.email.trim()) errors.email = 'Enter your email'
  else if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Enter a valid email address'
  if (!values.password) errors.password = 'Enter your password'
  return errors
}

function validateRegister(values) {
  const errors = {}
  if (!values.name.trim()) errors.name = 'Enter your full name'
  else if (values.name.trim().length < 2) errors.name = 'Name must be at least 2 characters'
  if (!values.studentId.trim()) errors.studentId = 'Enter your student ID'
  else if (!/^[A-Za-z0-9-]{2,20}$/.test(values.studentId.trim())) {
    errors.studentId = 'Use 2–20 letters, numbers or hyphens'
  }
  if (!values.email.trim()) errors.email = 'Enter your email'
  else if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Enter a valid email address'
  if (!values.password) errors.password = 'Choose a password'
  else if (values.password.length < 8) errors.password = 'Password must be at least 8 characters'
  if (!values.confirm) errors.confirm = 'Repeat your password'
  else if (values.confirm !== values.password) errors.confirm = 'Passwords do not match'
  return errors
}

function PasswordInput({ id, value, onChange, onBlur, invalid, placeholder, autoComplete, describedBy }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <Input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        invalid={invalid}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-describedby={describedBy}
        className="pr-11"
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors hover:bg-ink/5 hover:text-ink"
        aria-label={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
      </button>
    </div>
  )
}

function AuthLayout({ children }) {
  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand px-12 py-10 text-white lg:flex">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-brand shadow-sm">
              <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
            </span>
            <span className="font-display text-xl font-semibold tracking-tight">Joineazy</span>
          </div>
          <span className="rounded-full border border-white/25 px-3 py-1 text-xs font-medium text-white/85">
            Courses · Groups · Submissions
          </span>
        </div>

        <div className="my-10 max-w-lg">
          <h1 className="text-balance font-display text-4xl font-semibold leading-[1.05] tracking-tight xl:text-5xl">
            Coursework that keeps everyone in step.
          </h1>
          <p className="mt-4 max-w-md text-pretty text-[15px] leading-relaxed text-white/80">
            Courses, groups and assignment acknowledgments in one calm place — clarity for students, visibility for
            professors.
          </p>

          <div className="mt-9 flex max-w-sm flex-col gap-3" aria-hidden="true">
            <div className="-rotate-1 rounded-2xl bg-surface p-4 text-ink shadow-pop">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-lg bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-dark">CS201</span>
                <Badge tone="brand">Group</Badge>
              </div>
              <p className="mt-2 font-display text-base font-semibold">Lab report 1 — Linked lists</p>
              <div className="mt-3 flex items-center justify-between text-xs text-muted">
                <span>1 of 2 groups acknowledged</span>
                <span>50%</span>
              </div>
              <ProgressBar value={50} className="mt-1.5" />
            </div>
            <div className="ml-8 rotate-1 rounded-2xl bg-surface p-4 text-ink shadow-pop">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-success-soft text-success">
                  <Check className="h-4 w-4" strokeWidth={3} />
                </span>
                <div>
                  <p className="text-sm font-semibold">Submission acknowledged</p>
                  <p className="text-xs text-muted">Asha confirmed it for all of Alpha</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <ul className="space-y-2 text-sm text-white/85">
          {[
            'JWT sign-in with role-based dashboards',
            'Group acknowledgments by the leader, reflected for every member',
            'Live submission progress and filters for professors',
          ].map((item) => (
            <li key={item} className="flex items-center gap-2.5">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/15">
                <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
              </span>
              {item}
            </li>
          ))}
        </ul>
      </aside>

      <main className="flex min-h-screen flex-col justify-center px-5 py-10 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <Link to="/login" className="mb-8 inline-flex items-center gap-2.5 lg:hidden">
            <BrandMark />
            <span className="font-display text-xl font-semibold tracking-tight">Joineazy</span>
          </Link>
          {children}
        </div>
      </main>
    </div>
  )
}

export function LoginPage() {
  const { user, ready, login } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (ready && user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />
  }

  function update(field) {
    return (event) => {
      const value = event.target.value
      setValues((current) => ({ ...current, [field]: value }))
      if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }))
    }
  }

  function blur(field) {
    return () => {
      const next = validateLogin(values)
      if (next[field]) setErrors((current) => ({ ...current, [field]: next[field] }))
    }
  }

  async function submit(event) {
    event.preventDefault()
    const nextErrors = validateLogin(values)
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      const data = await login({ email: values.email.trim(), password: values.password })
      navigate(data.redirectTo || '/', { replace: true })
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  function fillDemo(role) {
    setValues(
      role === 'professor'
        ? { email: 'teacher@joineazy.dev', password: 'teacher123' }
        : { email: 'asha@joineazy.dev', password: 'student123' }
    )
    setErrors({})
    setFormError('')
  }

  return (
    <AuthLayout>
      <div className="rise">
        <h1 className="text-balance text-3xl font-semibold tracking-tight text-ink">Welcome back</h1>
        <p className="mt-2 text-pretty text-[15px] text-muted">
          Sign in with your campus email to pick up where you left off.
        </p>

        <div className="mt-6 rounded-2xl border border-line bg-surface p-3 shadow-card">
          <p className="px-1.5 pb-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">Try a demo account</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => fillDemo('professor')}
              className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 text-left transition-colors hover:border-brand/40 hover:bg-brand-soft/60"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-dark">
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-ink">Professor</span>
                <span className="block truncate text-xs text-muted">Priya Shah</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => fillDemo('student')}
              className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 text-left transition-colors hover:border-brand/40 hover:bg-brand-soft/60"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-dark">
                <UserRound className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-ink">Student</span>
                <span className="block truncate text-xs text-muted">Asha Menon</span>
              </span>
            </button>
          </div>
        </div>

        <form onSubmit={submit} noValidate className="mt-6 space-y-4">
          {formError ? <Alert tone="danger">{formError}</Alert> : null}

          <Field label="Email" htmlFor="email" error={errors.email}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@college.edu"
              value={values.email}
              onChange={update('email')}
              onBlur={blur('email')}
              invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
              required
            />
          </Field>

          <Field label="Password" htmlFor="password" error={errors.password}>
            <PasswordInput
              id="password"
              value={values.password}
              onChange={update('password')}
              onBlur={blur('password')}
              invalid={Boolean(errors.password)}
              placeholder="Your password"
              autoComplete="current-password"
              describedBy={errors.password ? 'password-error' : undefined}
            />
          </Field>

          <Button type="submit" size="lg" className="w-full" loading={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          New here?{' '}
          <Link to="/register" className="font-semibold text-brand-dark hover:underline">
            Create a student account
          </Link>
        </p>
      </div>
    </AuthLayout>
  )
}

export function RegisterPage() {
  const { user, ready, register } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState({ name: '', studentId: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (ready && user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />
  }

  function update(field) {
    return (event) => {
      const value = event.target.value
      setValues((current) => ({ ...current, [field]: value }))
      if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }))
    }
  }

  function blur(field) {
    return () => {
      const next = validateRegister(values)
      if (next[field]) setErrors((current) => ({ ...current, [field]: next[field] }))
    }
  }

  async function submit(event) {
    event.preventDefault()
    const nextErrors = validateRegister(values)
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      await register({
        name: values.name.trim(),
        studentId: values.studentId.trim().toUpperCase(),
        email: values.email.trim(),
        password: values.password,
      })
      navigate('/', { replace: true })
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <div className="rise">
        <h1 className="text-balance text-3xl font-semibold tracking-tight text-ink">Create your student account</h1>
        <p className="mt-2 text-pretty text-[15px] text-muted">
          Join your courses, form a group and acknowledge submissions in one place.
        </p>

        <form onSubmit={submit} noValidate className="mt-7 space-y-4">
          {formError ? <Alert tone="danger">{formError}</Alert> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="name" error={errors.name}>
              <Input
                id="name"
                autoComplete="name"
                placeholder="Asha Menon"
                value={values.name}
                onChange={update('name')}
                onBlur={blur('name')}
                invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'name-error' : undefined}
                required
              />
            </Field>
            <Field label="Student ID" htmlFor="studentId" error={errors.studentId}>
              <Input
                id="studentId"
                autoComplete="off"
                placeholder="S1001"
                value={values.studentId}
                onChange={update('studentId')}
                onBlur={blur('studentId')}
                invalid={Boolean(errors.studentId)}
                aria-describedby={errors.studentId ? 'studentId-error' : undefined}
                required
              />
            </Field>
          </div>

          <Field label="Email" htmlFor="reg-email" error={errors.email}>
            <Input
              id="reg-email"
              type="email"
              autoComplete="email"
              placeholder="you@college.edu"
              value={values.email}
              onChange={update('email')}
              onBlur={blur('email')}
              invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'reg-email-error' : undefined}
              required
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Password" htmlFor="reg-password" error={errors.password} hint="At least 8 characters">
              <PasswordInput
                id="reg-password"
                value={values.password}
                onChange={update('password')}
                onBlur={blur('password')}
                invalid={Boolean(errors.password)}
                placeholder="Choose a password"
                autoComplete="new-password"
                describedBy={errors.password ? 'reg-password-error' : 'reg-password-hint'}
              />
            </Field>
            <Field label="Confirm password" htmlFor="reg-confirm" error={errors.confirm}>
              <PasswordInput
                id="reg-confirm"
                value={values.confirm}
                onChange={update('confirm')}
                onBlur={blur('confirm')}
                invalid={Boolean(errors.confirm)}
                placeholder="Repeat it"
                autoComplete="new-password"
                describedBy={errors.confirm ? 'reg-confirm-error' : undefined}
              />
            </Field>
          </div>

          <Button type="submit" size="lg" className="w-full" loading={submitting}>
            {submitting ? 'Creating your account…' : 'Create account'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand-dark hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  )
}
