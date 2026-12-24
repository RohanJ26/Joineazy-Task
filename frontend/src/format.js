export function countLabel(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural}`
}

export function formatWhen(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

export function formatDate(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(value))
}

function relativeSpan(ms) {
  const abs = Math.abs(ms)
  const minutes = Math.round(abs / 60000)
  if (minutes < 1) return null
  if (minutes < 60) return `${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'}`
  const days = Math.round(hours / 24)
  if (days < 14) return `${days} ${days === 1 ? 'day' : 'days'}`
  return null
}

export function dueLabel(dueAt, now = Date.now()) {
  if (!dueAt) return ''
  const diff = new Date(dueAt).getTime() - now
  const span = relativeSpan(diff)
  if (!span) return `Due ${formatWhen(dueAt)}`
  return diff < 0 ? `Overdue by ${span}` : `Due in ${span}`
}

export function timeAgo(value) {
  if (!value) return ''
  const diff = Date.now() - new Date(value).getTime()
  const span = relativeSpan(diff)
  if (!span) return formatWhen(value)
  return `${span} ago`
}

export function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

export function toLocalInput(value) {
  if (!value) return ''
  const date = new Date(value)
  const pad = (part) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function greeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}
