import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Info,
  Loader2,
  Users,
  User,
  X,
} from 'lucide-react'
import { initials } from '../format'

export function cn(...parts) {
  return parts.filter(Boolean).join(' ')
}

export function Spinner({ className = 'h-4 w-4' }) {
  return <Loader2 className={cn('animate-spin', className)} aria-hidden="true" />
}

const buttonBase =
  'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55'

const buttonVariants = {
  primary: 'bg-brand text-white shadow-sm hover:bg-brand-dark',
  secondary: 'border border-line-strong bg-surface text-ink hover:border-brand/40 hover:text-brand-dark',
  soft: 'bg-brand-soft text-brand-dark hover:bg-brand/15',
  ghost: 'text-muted hover:bg-ink/5 hover:text-ink',
  danger: 'bg-danger-soft text-danger hover:bg-danger hover:text-white',
  'danger-solid': 'bg-danger text-white hover:bg-danger/90',
}

const buttonSizes = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-11 px-5 text-[15px]',
}

export function Button({
  as: Component = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  iconRight: IconRight,
  className = '',
  children,
  disabled,
  type,
  ...props
}) {
  const isButton = Component === 'button'
  return (
    <Component
      {...(isButton ? { type: type || 'button', disabled: disabled || loading } : {})}
      className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)}
      {...props}
    >
      {loading ? (
        <Spinner />
      ) : Icon ? (
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : null}
      {children}
      {IconRight && !loading ? <IconRight className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
    </Component>
  )
}

const badgeTones = {
  neutral: 'bg-ink/[0.06] text-muted',
  brand: 'bg-brand-soft text-brand-dark',
  success: 'bg-success-soft text-success',
  amber: 'bg-amber-soft text-amber',
  danger: 'bg-danger-soft text-danger',
}

export function Badge({ tone = 'neutral', icon: Icon, className = '', children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium',
        badgeTones[tone] || badgeTones.neutral,
        className
      )}
    >
      {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden="true" /> : null}
      {children}
    </span>
  )
}

const statusConfig = {
  submitted: { label: 'Submitted', tone: 'success', icon: CheckCircle2 },
  pending: { label: 'Pending', tone: 'amber', icon: Clock },
  overdue: { label: 'Overdue', tone: 'danger', icon: AlertTriangle },
}

export function StatusBadge({ status, className = '' }) {
  const config = statusConfig[status] || { label: status, tone: 'neutral', icon: Clock }
  return (
    <Badge tone={config.tone} icon={config.icon} className={className}>
      {config.label}
    </Badge>
  )
}

export function TypeBadge({ type, className = '' }) {
  const isGroup = type === 'group'
  return (
    <Badge tone={isGroup ? 'brand' : 'neutral'} icon={isGroup ? Users : User} className={className}>
      {isGroup ? 'Group' : 'Individual'}
    </Badge>
  )
}

export function Card({ as: Component = 'div', className = '', children, ...props }) {
  return (
    <Component className={cn('rounded-2xl border border-line bg-surface shadow-card', className)} {...props}>
      {children}
    </Component>
  )
}

const barTones = {
  brand: 'bg-brand',
  success: 'bg-success-bright',
  amber: 'bg-amber-bright',
  danger: 'bg-danger',
}

const barSizes = {
  sm: 'h-1.5',
  md: 'h-2',
  lg: 'h-2.5',
}

export function ProgressBar({ value = 0, tone = 'brand', size = 'md', className = '', label }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label || `${clamped}% complete`}
      className={cn('w-full overflow-hidden rounded-full bg-line', barSizes[size], className)}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-700 ease-out', barTones[tone] || barTones.brand)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}

const ringTones = {
  brand: 'text-brand',
  success: 'text-success-bright',
  amber: 'text-amber-bright',
  danger: 'text-danger',
}

export function ProgressRing({ value = 0, size = 132, stroke = 12, tone = 'brand', label, className = '', children }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)))
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius

  return (
    <div
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label || `${clamped}% complete`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-line" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke="currentColor"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          className={cn('transition-[stroke-dashoffset] duration-1000 ease-out', ringTones[tone] || ringTones.brand)}
        />
      </svg>
      {children ? <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div> : null}
    </div>
  )
}

export const inputClass =
  'w-full rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none transition placeholder:text-muted/55 focus:border-brand focus:ring-4 focus:ring-brand/15 disabled:cursor-not-allowed disabled:bg-canvas disabled:opacity-70'

const invalidClass = 'border-danger focus:border-danger focus:ring-danger/15'

export function Input({ invalid, className = '', ...props }) {
  return <input aria-invalid={invalid || undefined} className={cn(inputClass, invalid && invalidClass, className)} {...props} />
}

export function Textarea({ invalid, className = '', ...props }) {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={cn(inputClass, 'min-h-28 resize-y leading-relaxed', invalid && invalidClass, className)}
      {...props}
    />
  )
}

export function Select({ invalid, className = '', children, ...props }) {
  return (
    <div className="relative">
      <select
        aria-invalid={invalid || undefined}
        className={cn(inputClass, 'appearance-none pr-10', invalid && invalidClass, className)}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
    </div>
  )
}

export function Field({ label, htmlFor, hint, error, required, className = '', children }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="flex items-center gap-1 text-sm font-medium text-ink">
        {label}
        {required ? (
          <span className="text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

const alertTones = {
  danger: { wrap: 'border-danger/25 bg-danger-soft text-danger', icon: AlertTriangle },
  success: { wrap: 'border-success/25 bg-success-soft text-success', icon: CheckCircle2 },
  info: { wrap: 'border-brand/20 bg-brand-soft text-brand-deep', icon: Info },
  amber: { wrap: 'border-amber/25 bg-amber-soft text-amber', icon: AlertTriangle },
}

export function Alert({ tone = 'danger', title, className = '', children }) {
  const config = alertTones[tone] || alertTones.danger
  const Icon = config.icon
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm', config.wrap, className)}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn(title && 'mt-0.5', 'leading-relaxed')}>{children}</div> : null}
      </div>
    </div>
  )
}

export function EmptyState({ icon: Icon, title, children, action, className = '' }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface/60 px-6 py-12 text-center',
        className
      )}
    >
      {Icon ? (
        <span className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-brand-soft text-brand-dark">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      ) : null}
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      {children ? <div className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">{children}</div> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

const avatarSizes = {
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-9 w-9 text-xs',
  lg: 'h-11 w-11 text-sm',
}

export function Avatar({ name = '', size = 'md', className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-full bg-brand-soft font-semibold uppercase tracking-wide text-brand-dark ring-2 ring-surface',
        avatarSizes[size],
        className
      )}
    >
      {initials(name) || '?'}
    </span>
  )
}

export function AvatarStack({ people = [], max = 4, size = 'sm' }) {
  const shown = people.slice(0, max)
  const extra = people.length - shown.length
  return (
    <div className="flex items-center">
      {shown.map((person, index) => (
        <Avatar key={person.id || person.name || index} name={person.name} size={size} className={index > 0 ? '-ml-2' : ''} />
      ))}
      {extra > 0 ? (
        <span className="-ml-2 inline-grid h-7 w-7 place-items-center rounded-full bg-ink/[0.07] text-[11px] font-semibold text-muted ring-2 ring-surface">
          +{extra}
        </span>
      ) : null}
    </div>
  )
}

export function Skeleton({ className = '' }) {
  return <div className={cn('skeleton rounded-xl', className)} aria-hidden="true" />
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="grid min-h-screen place-items-center bg-canvas" role="status">
      <div className="flex flex-col items-center gap-3 text-muted">
        <Spinner className="h-6 w-6 text-brand" />
        <span className="text-sm">{label}</span>
      </div>
    </div>
  )
}

export function SuccessCheck({ size = 56, className = '' }) {
  return (
    <span
      className={cn('pop inline-grid shrink-0 place-items-center rounded-full bg-success-soft text-success', className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="h-[55%] w-[55%]">
        <path d="M5 12.5l4.2 4.2L19 7" className="check-draw" />
      </svg>
    </span>
  )
}

export function BackLink({ to, children = 'Back' }) {
  return (
    <Link to={to} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-ink">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {children}
    </Link>
  )
}

export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-brand-dark">{eyebrow}</p>
        ) : null}
        <h1 className="text-balance text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-pretty text-[15px] text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </div>
  )
}

const statTones = {
  brand: 'bg-brand-soft text-brand-dark',
  success: 'bg-success-soft text-success',
  amber: 'bg-amber-soft text-amber',
  danger: 'bg-danger-soft text-danger',
}

export function StatCard({ icon: Icon, label, value, hint, tone = 'brand', className = '' }) {
  return (
    <Card className={cn('p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted">{label}</p>
          <p className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">{value}</p>
        </div>
        {Icon ? (
          <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', statTones[tone])}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        ) : null}
      </div>
      {hint ? <p className="mt-3 text-sm text-muted">{hint}</p> : null}
    </Card>
  )
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

export function Modal({ open, onClose, title, description, children, footer, labelledBy = 'modal-title' }) {
  const dialogRef = useRef(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return undefined

    const dialog = dialogRef.current
    const previousFocus = document.activeElement
    if (dialog && !dialog.contains(document.activeElement)) dialog.focus()

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseRef.current?.()
        return
      }
      if (event.key !== 'Tab' || !dialog) return

      const focusable = [...dialog.querySelectorAll(FOCUSABLE_SELECTOR)]
      if (focusable.length === 0) {
        event.preventDefault()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/45 p-4 backdrop-blur-sm sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCloseRef.current?.()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className="pop w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-pop outline-none"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={labelledBy} className="text-xl font-semibold text-ink">
              {title}
            </h2>
            {description ? <p className="mt-1.5 text-sm leading-relaxed text-muted">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-ink/5 hover:text-ink"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {children ? <div className="mt-4">{children}</div> : null}
        {footer ? <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div> : null}
      </div>
    </div>,
    document.body
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  loading = false,
}) {
  return (
    <Modal
      open={open}
      onClose={loading ? () => {} : onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger-solid' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  )
}

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((item) => item.id !== id))
  }, [])

  const push = useCallback(
    (toast) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setToasts((list) => [...list, { id, tone: 'success', ...toast }])
      window.setTimeout(() => dismiss(id), toast.duration || 4200)
      return id
    },
    [dismiss]
  )

  const value = useMemo(() => ({ toast: push, dismiss }), [push, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[90] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-6 sm:items-end"
        aria-live="polite"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className={cn(
              'pop pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border bg-surface px-4 py-3 shadow-pop',
              item.tone === 'error' ? 'border-danger/25' : 'border-line'
            )}
          >
            <span
              className={cn(
                'mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full',
                item.tone === 'error' ? 'bg-danger-soft text-danger' : 'bg-success-soft text-success'
              )}
            >
              {item.tone === 'error' ? (
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              {item.title ? <p className="text-sm font-semibold text-ink">{item.title}</p> : null}
              {item.description ? <p className="text-sm leading-relaxed text-muted">{item.description}</p> : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              className="rounded-lg p-1 text-muted transition-colors hover:bg-ink/5 hover:text-ink"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside ToastProvider')
  return context
}
