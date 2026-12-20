export function countLabel(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural}`
}

export function formatWhen(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export function isPastDue(dueAt, confirmed) {
  return !confirmed && new Date(dueAt).getTime() < Date.now()
}

export function toLocalInput(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  const pad = (part) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
