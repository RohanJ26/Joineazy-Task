export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'HttpError'
    this.status = status
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

export function parse(schema, data, fallback = 'Check the form and try again') {
  const result = schema.safeParse(data)
  if (!result.success) {
    const issue = result.error.issues[0]
    const field = issue?.path?.join('.')
    const message = issue?.message || fallback
    throw new HttpError(400, field && message === 'Required' ? `${field} is required` : message)
  }
  return result.data
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function assertUuid(value, message = 'Not found') {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
    throw new HttpError(404, message)
  }
  return value
}

export function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    studentId: row.student_id,
  }
}

export function publicStudent(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    studentId: row.student_id,
  }
}
