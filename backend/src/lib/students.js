import { HttpError } from './http.js'

export async function findStudent({ email, studentId }, run) {
  const normalizedEmail = email?.trim().toLowerCase() || ''
  const normalizedId = studentId?.trim().toUpperCase() || ''

  if (!normalizedEmail && !normalizedId) {
    throw new HttpError(400, 'Enter an email or a student ID')
  }
  if (normalizedEmail && normalizedId) {
    throw new HttpError(400, 'Enter an email or a student ID, not both')
  }

  const { rows } = normalizedEmail
    ? await run(
        `SELECT id, name, email, role, student_id
         FROM users
         WHERE email = $1 AND role = 'student'`,
        [normalizedEmail]
      )
    : await run(
        `SELECT id, name, email, role, student_id
         FROM users
         WHERE student_id = $1`,
        [normalizedId]
      )

  if (!rows[0]) {
    throw new HttpError(404, 'No student found with those details')
  }
  return rows[0]
}
