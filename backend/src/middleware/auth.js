import jwt from 'jsonwebtoken'
import { query } from '../db.js'
import { HttpError, publicUser } from '../lib/http.js'

const ALGORITHM = 'HS256'

function jwtSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret || secret.length < 16) {
    throw new Error('JWT_SECRET is missing or too short. Set a random string of at least 16 characters.')
  }
  return secret
}

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, jwtSecret(), {
    algorithm: ALGORITHM,
    expiresIn: '7d',
  })
}

export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''

  if (!token) {
    next(new HttpError(401, 'Sign in to continue'))
    return
  }

  let secret
  try {
    secret = jwtSecret()
  } catch (error) {
    next(error)
    return
  }

  let payload
  try {
    payload = jwt.verify(token, secret, { algorithms: [ALGORITHM] })
  } catch {
    next(new HttpError(401, 'Your session has expired. Sign in again.'))
    return
  }

  try {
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
  } catch (error) {
    next(error)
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
