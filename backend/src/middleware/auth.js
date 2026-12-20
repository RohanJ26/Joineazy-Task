import jwt from 'jsonwebtoken'
import { query } from '../db.js'
import { HttpError } from '../lib/http.js'
import { publicUser } from '../lib/http.js'

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  })
}

export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) {
    next(new HttpError(401, 'Sign in to continue'))
    return
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    const { rows } = await query(
      `SELECT id, name, email, role, student_id
       FROM users
       WHERE id = $1`,
      [payload.sub]
    )
    if (!rows[0]) {
      next(new HttpError(401, 'Sign in to continue'))
      return
    }
    req.user = publicUser(rows[0])
    next()
  } catch {
    next(new HttpError(401, 'Sign in to continue'))
  }
}

export function requireRole(role) {
  return (req, _res, next) => {
    if (req.user?.role !== role) {
      next(new HttpError(403, 'You do not have access to that'))
      return
    }
    next()
  }
}
