import { HttpError } from './http.js'

export function normalizeStudentLookup({ email, studentId } = {}) {
  const normalizedEmail = (email || '').trim().toLowerCase()
  const normalizedId = (studentId || '').trim().toUpperCase()

  if (!normalizedEmail && !normalizedId) {
    throw new HttpError(400, 'Enter an email or a student ID')
  }
  if (normalizedEmail && normalizedId) {
    throw new HttpError(400, 'Enter an email or a student ID, not both')
  }
  return normalizedEmail ? { email: normalizedEmail } : { studentId: normalizedId }
}

export async function findStudent(input, run) {
  const lookup = normalizeStudentLookup(input)
  const { rows } = lookup.email
    ? await run(
        `SELECT id, name, email, role, student_id
         FROM users
         WHERE lower(email) = $1 AND role = 'student'`,
        [lookup.email]
      )
    : await run(
        `SELECT id, name, email, role, student_id
         FROM users
         WHERE upper(student_id) = $1 AND role = 'student'`,
        [lookup.studentId]
      )

  if (!rows[0]) {
    throw new HttpError(404, 'No student found with those details')
  }
  return rows[0]
}
