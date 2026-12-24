import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { query } from '../db.js'
import { asyncHandler, HttpError, parse, publicUser } from '../lib/http.js'
import { rateLimit } from '../lib/rateLimit.js'
import { requireAuth, signToken } from '../middleware/auth.js'

const router = Router()

const registerSchema = z.object({
  name: z
    .string({ required_error: 'Enter your full name' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name is too long'),
  email: z
    .string({ required_error: 'Enter your email' })
    .trim()
    .toLowerCase()
    .email('Enter a valid email address')
    .max(160, 'Email is too long'),
  password: z
    .string({ required_error: 'Choose a password' })
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password is too long'),
  studentId: z
    .string({ required_error: 'Enter your student ID' })
    .trim()
    .min(2, 'Student ID must be at least 2 characters')
    .max(20, 'Student ID is too long')
    .regex(/^[A-Za-z0-9-]+$/, 'Student ID can use letters, numbers and hyphens'),
})

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
})

function authPayload(user) {
  return {
    token: signToken(user),
    user,
    // Role-based landing route so every client redirects consistently.
    redirectTo: user.role === 'admin' ? '/admin' : '/',
  }
}

const loginLimiter = rateLimit({
  max: 15,
  key: (req) => `${req.ip}:${(req.body?.email || '').toLowerCase()}`,
})

router.post(
  '/register',
  rateLimit({ max: 30 }),
  asyncHandler(async (req, res) => {
    const input = parse(registerSchema, req.body)
    const studentId = input.studentId.toUpperCase()
    const passwordHash = await bcrypt.hash(input.password, 10)

    try {
      const { rows } = await query(
        `INSERT INTO users (name, email, password_hash, role, student_id)
         VALUES ($1, $2, $3, 'student', $4)
         RETURNING id, name, email, role, student_id`,
        [input.name, input.email, passwordHash, studentId]
      )
      const user = publicUser(rows[0])
      res.status(201).json(authPayload(user))
    } catch (error) {
      if (error.code === '23505') {
        const constraint = error.constraint || ''
        if (constraint.includes('student')) {
          throw new HttpError(409, 'That student ID is already registered')
        }
        throw new HttpError(409, 'That email is already registered')
      }
      throw error
    }
  })
)

router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const input = parse(loginSchema, req.body)
    const { rows } = await query(
      `SELECT id, name, email, role, student_id, password_hash
       FROM users
       WHERE lower(email) = $1`,
      [input.email]
    )
    const row = rows[0]
    const matches = row && (await bcrypt.compare(input.password, row.password_hash))
    if (!matches) {
      throw new HttpError(401, 'Email or password is incorrect')
    }
    const user = publicUser(row)
    res.json(authPayload(user))
  })
)

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user, redirectTo: req.user.role === 'admin' ? '/admin' : '/' })
  })
)

export default router
