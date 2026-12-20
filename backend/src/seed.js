import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import bcrypt from 'bcryptjs'
import { pool } from './db.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const schema = fs.readFileSync(path.join(__dirname, 'sql', '001_schema.sql'), 'utf8')

const people = [
  { key: 'teacher', name: 'Priya Shah', email: 'teacher@joineazy.dev', studentId: null, role: 'admin', password: 'teacher123' },
  { key: 'asha', name: 'Asha Menon', email: 'asha@joineazy.dev', studentId: 'S1001', role: 'student', password: 'student123' },
  { key: 'rohan', name: 'Rohan Iyer', email: 'rohan@joineazy.dev', studentId: 'S1002', role: 'student', password: 'student123' },
  { key: 'meera', name: 'Meera Kapoor', email: 'meera@joineazy.dev', studentId: 'S1003', role: 'student', password: 'student123' },
  { key: 'dev', name: 'Dev Patel', email: 'dev@joineazy.dev', studentId: 'S1004', role: 'student', password: 'student123' },
]

async function main() {
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;')
  await pool.query(schema)

  const studentHash = await bcrypt.hash('student123', 10)
  const teacherHash = await bcrypt.hash('teacher123', 10)
  const ids = {}

  for (const person of people) {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, student_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [person.name, person.email, person.role === 'admin' ? teacherHash : studentHash, person.role, person.studentId]
    )
    ids[person.key] = rows[0].id
  }

  const alpha = await pool.query(
    `INSERT INTO groups (name, creator_id) VALUES ('Alpha', $1) RETURNING id`,
    [ids.asha]
  )
  const beta = await pool.query(
    `INSERT INTO groups (name, creator_id) VALUES ('Beta', $1) RETURNING id`,
    [ids.rohan]
  )
  const alphaId = alpha.rows[0].id
  const betaId = beta.rows[0].id

  await pool.query(
    `INSERT INTO group_members (group_id, user_id)
     VALUES ($1, $2), ($1, $3), ($1, $4), ($5, $6)`,
    [alphaId, ids.asha, ids.rohan, ids.meera, betaId, ids.rohan]
  )

  await pool.query(
    `INSERT INTO group_invites (group_id, inviter_id, invitee_id, status, responded_at)
     VALUES ($1, $2, $3, 'accepted', now())`,
    [alphaId, ids.asha, ids.meera]
  )
  await pool.query(
    `INSERT INTO group_invites (group_id, inviter_id, invitee_id)
     VALUES ($1, $2, $3)`,
    [betaId, ids.rohan, ids.dev]
  )

  const lab = await pool.query(
    `INSERT INTO assignments (title, description, due_at, onedrive_url, audience, group_id, created_by)
     VALUES (
       'Lab report',
       'Upload the group lab report to the shared folder, then confirm here.',
       now() + interval '5 days',
       'https://onedrive.live.com/edit.aspx?id=lab-report',
       'group',
       $1,
       $2
     )
     RETURNING id`,
    [alphaId, ids.teacher]
  )
  const reflection = await pool.query(
    `INSERT INTO assignments (title, description, due_at, onedrive_url, audience, created_by)
     VALUES (
       'Individual reflection',
       'Write a one-page reflection and upload it to the class folder, then confirm your own submission.',
       now() + interval '3 days',
       'https://onedrive.live.com/edit.aspx?id=reflection',
       'all_students',
       $1
     )
     RETURNING id`,
    [ids.teacher]
  )

  await pool.query(
    `INSERT INTO submissions (assignment_id, group_id, confirmed_by)
     VALUES ($1, $2, $3)`,
    [lab.rows[0].id, alphaId, ids.asha]
  )
  await pool.query(
    `INSERT INTO submissions (assignment_id, user_id, confirmed_by)
     VALUES ($1, $2, $2)`,
    [reflection.rows[0].id, ids.rohan]
  )

  console.log('Database reset and seeded')
  console.log('Teacher  teacher@joineazy.dev  / teacher123')
  console.log('Students asha, rohan, meera, dev @joineazy.dev / student123')
  await pool.end()
}

main().catch(async (error) => {
  console.error(error)
  await pool.end()
  process.exit(1)
})
