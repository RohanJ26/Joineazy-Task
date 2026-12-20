import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { pool } from './db.js'

const adminSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  password: z.string().min(12).max(72),
})

async function main() {
  const input = adminSchema.parse({
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  })
  const email = input.email.toLowerCase()
  const passwordHash = await bcrypt.hash(input.password, 10)

  try {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role, student_id)
       VALUES ($1, $2, $3, 'admin', NULL)`,
      [input.name, email, passwordHash]
    )
  } catch (error) {
    if (error.code === '23505') {
      throw new Error('An account already uses this email; choose a new admin email.')
    }
    throw error
  }

  console.log(`Created admin account for ${email}`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => pool.end())
