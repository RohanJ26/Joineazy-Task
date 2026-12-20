import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { query } from '../db.js'
import { asyncHandler, HttpError, publicUser } from '../lib/http.js'
import { requireAuth, signToken } from '../middleware/auth.js'

const router = Router()

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(72),
  studentId: z
    .string()
    .trim()
    .min(2)
    .max(20)
    .regex(/^[A-Za-z0-9-]+$/, 'Student ID can use letters, numbers, and hyphens'),
})

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
})

function parse(schema, body) {
  const result = schema.safeParse(body)
  if (!result.success) {
    throw new HttpError(400, result.error.issues[0]?.message || 'Check the form and try again')
  }
  return result.data
}

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const input = parse(registerSchema, req.body)
    const email = input.email.toLowerCase()
    const studentId = input.studentId.toUpperCase()
    const passwordHash = await bcrypt.hash(input.password, 10)

    try {
      const { rows } = await query(
        `INSERT INTO users (name, email, password_hash, role, student_id)
         VALUES ($1, $2, $3, 'student', $4)
         RETURNING id, name, email, role, student_id`,
        [input.name, email, passwordHash, studentId]
      )
      const user = publicUser(rows[0])
      res.status(201).json({ token: signToken(user), user })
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
  asyncHandler(async (req, res) => {
    const input = parse(loginSchema, req.body)
    const { rows } = await query(
      `SELECT id, name, email, role, student_id, password_hash
       FROM users
       WHERE email = $1`,
      [input.email.toLowerCase()]
    )
    const row = rows[0]
    const matches = row && (await bcrypt.compare(input.password, row.password_hash))
    if (!matches) {
      throw new HttpError(401, 'Email or password is incorrect')
    }
    const user = publicUser(row)
    res.json({ token: signToken(user), user })
  })
)

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user })
  })
)

export default router
