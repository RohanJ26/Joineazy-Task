import { Router } from 'express'
import { z } from 'zod'
import { query } from '../db.js'
import { asyncHandler, HttpError } from '../lib/http.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

const writeSchema = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().max(5000).optional().default(''),
  dueAt: z.string().datetime({ offset: true }).or(z.string().datetime()),
  oneDriveUrl: z
    .string()
    .trim()
    .url()
    .refine((value) => value.startsWith('https://'), 'The submission link must start with https://'),
})

const createSchema = writeSchema.and(
  z.discriminatedUnion('audience', [
    z.object({ audience: z.literal('all_students') }),
    z.object({
      audience: z.literal('group'),
      groupId: z.string().uuid(),
    }),
  ])
)

function parse(schema, body) {
  const result = schema.safeParse(body)
  if (!result.success) {
    throw new HttpError(400, result.error.issues[0]?.message || 'Check the form and try again')
  }
  return result.data
}

function mapAssignment(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    dueAt: row.due_at,
    oneDriveUrl: row.onedrive_url,
    audience: row.audience,
    groupId: row.group_id,
    groupName: row.group_name || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    confirmed: Boolean(row.confirmed_at),
    confirmedAt: row.confirmed_at || null,
    confirmedByName: row.confirmed_by_name || null,
  }
}

const studentListSql = `
  SELECT a.id, a.title, a.description, a.due_at, a.onedrive_url, a.audience,
         a.group_id, g.name AS group_name, a.created_at, a.updated_at,
         s.confirmed_at, cu.name AS confirmed_by_name
  FROM assignments a
  LEFT JOIN groups g ON g.id = a.group_id
  LEFT JOIN submissions s ON s.assignment_id = a.id
    AND (
      (a.audience = 'all_students' AND s.user_id = $1)
      OR (a.audience = 'group' AND s.group_id = a.group_id)
    )
  LEFT JOIN users cu ON cu.id = s.confirmed_by
  WHERE a.audience = 'all_students'
     OR a.group_id IN (SELECT group_id FROM group_members WHERE user_id = $1)
  ORDER BY a.due_at
`

router.get(
  '/',
  asyncHandler(async (req, res) => {
    if (req.user.role === 'admin') {
      const { rows } = await query(
        `SELECT a.id, a.title, a.description, a.due_at, a.onedrive_url, a.audience,
                a.group_id, g.name AS group_name, a.created_at, a.updated_at,
                CASE
                  WHEN a.audience = 'group' THEN
                    CASE WHEN EXISTS (
                      SELECT 1 FROM submissions s
                      WHERE s.assignment_id = a.id AND s.group_id = a.group_id
                    ) THEN 1 ELSE 0 END
                  ELSE (
                    SELECT count(*)::int FROM submissions s
                    WHERE s.assignment_id = a.id AND s.user_id IS NOT NULL
                  )
                END AS confirmed_count,
                CASE
                  WHEN a.audience = 'group' THEN 1
                  ELSE (SELECT count(*)::int FROM users WHERE role = 'student')
                END AS total_count
         FROM assignments a
         LEFT JOIN groups g ON g.id = a.group_id
         ORDER BY a.due_at`
      )
      res.json({
        assignments: rows.map((row) => ({
          ...mapAssignment({ ...row, confirmed_at: null, confirmed_by_name: null }),
          confirmed: undefined,
          confirmedAt: undefined,
          confirmedByName: undefined,
          progress: { confirmed: row.confirmed_count, total: row.total_count },
        })),
      })
      return
    }

    const { rows } = await query(studentListSql, [req.user.id])
    res.json({ assignments: rows.map(mapAssignment) })
  })
)

router.post(
  '/',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const input = parse(createSchema, req.body)
    let groupId = null
    if (input.audience === 'group') {
      const group = await query(`SELECT id, name FROM groups WHERE id = $1`, [input.groupId])
      if (!group.rows[0]) throw new HttpError(400, 'Choose a group that still exists')
      groupId = group.rows[0].id
    }
    const { rows } = await query(
      `INSERT INTO assignments (title, description, due_at, onedrive_url, audience, group_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [input.title, input.description, input.dueAt, input.oneDriveUrl, input.audience, groupId, req.user.id]
    )
    res.status(201).json({ id: rows[0].id })
  })
)

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const assignment = await loadVisibleAssignment(req.params.id, req.user)
    const payload = { assignment: mapAssignment(assignment) }

    if (req.user.role === 'admin') {
      if (assignment.audience === 'group') {
        const members = await query(
          `SELECT u.id, u.name, u.email, u.student_id, (u.id = g.creator_id) AS is_owner
           FROM group_members m
           JOIN users u ON u.id = m.user_id
           JOIN groups g ON g.id = m.group_id
           WHERE m.group_id = $1
           ORDER BY is_owner DESC, u.name`,
          [assignment.group_id]
        )
        payload.progress = { confirmed: assignment.confirmed_at ? 1 : 0, total: 1 }
        payload.members = members.rows.map((row) => ({
          id: row.id,
          name: row.name,
          email: row.email,
          studentId: row.student_id,
          isOwner: row.is_owner,
          confirmed: Boolean(assignment.confirmed_at),
        }))
      } else {
        const students = await query(
          `SELECT u.id, u.name, u.email, u.student_id, s.confirmed_at, cu.name AS confirmed_by_name
           FROM users u
           LEFT JOIN submissions s ON s.assignment_id = $1 AND s.user_id = u.id
           LEFT JOIN users cu ON cu.id = s.confirmed_by
           WHERE u.role = 'student'
           ORDER BY u.name`,
          [assignment.id]
        )
        payload.students = students.rows.map((row) => ({
          id: row.id,
          name: row.name,
          email: row.email,
          studentId: row.student_id,
          confirmed: Boolean(row.confirmed_at),
          confirmedAt: row.confirmed_at,
          confirmedByName: row.confirmed_by_name,
        }))
        payload.progress = {
          confirmed: payload.students.filter((student) => student.confirmed).length,
          total: payload.students.length,
        }
      }
    }

    res.json(payload)
  })
)

router.patch(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const input = parse(writeSchema, req.body)
    const { rows } = await query(
      `UPDATE assignments
       SET title = $1, description = $2, due_at = $3, onedrive_url = $4, updated_at = now()
       WHERE id = $5
       RETURNING id`,
      [input.title, input.description, input.dueAt, input.oneDriveUrl, req.params.id]
    )
    if (!rows[0]) throw new HttpError(404, 'Assignment not found')
    res.json({ id: rows[0].id })
  })
)

router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { rowCount } = await query(`DELETE FROM assignments WHERE id = $1`, [req.params.id])
    if (!rowCount) throw new HttpError(404, 'Assignment not found')
    res.json({ ok: true })
  })
)

router.post(
  '/:id/confirm',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    if (req.body?.acknowledged !== true) {
      throw new HttpError(400, 'Confirm only after acknowledging the submission')
    }
    const assignment = await loadVisibleAssignment(req.params.id, req.user)
    if (assignment.confirmed_at) {
      throw new HttpError(409, 'This submission is already confirmed')
    }

    try {
      if (assignment.audience === 'group') {
        await query(
          `INSERT INTO submissions (assignment_id, group_id, confirmed_by)
           VALUES ($1, $2, $3)`,
          [assignment.id, assignment.group_id, req.user.id]
        )
      } else {
        await query(
          `INSERT INTO submissions (assignment_id, user_id, confirmed_by)
           VALUES ($1, $2, $3)`,
          [assignment.id, req.user.id, req.user.id]
        )
      }
    } catch (error) {
      if (error.code === '23505') {
        throw new HttpError(409, 'This submission is already confirmed')
      }
      throw error
    }

    res.status(201).json({ confirmed: true })
  })
)

async function loadVisibleAssignment(id, user) {
  if (user.role === 'admin') {
    const { rows } = await query(
      `SELECT a.*, g.name AS group_name, s.confirmed_at, cu.name AS confirmed_by_name
       FROM assignments a
       LEFT JOIN groups g ON g.id = a.group_id
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.group_id = a.group_id
       LEFT JOIN users cu ON cu.id = s.confirmed_by
       WHERE a.id = $1`,
      [id]
    )
    if (!rows[0]) throw new HttpError(404, 'Assignment not found')
    return rows[0]
  }

  const { rows } = await query(
    `SELECT a.*, g.name AS group_name, s.confirmed_at, cu.name AS confirmed_by_name
     FROM assignments a
     LEFT JOIN groups g ON g.id = a.group_id
     LEFT JOIN submissions s ON s.assignment_id = a.id
       AND (
         (a.audience = 'all_students' AND s.user_id = $1)
         OR (a.audience = 'group' AND s.group_id = a.group_id)
       )
     LEFT JOIN users cu ON cu.id = s.confirmed_by
     WHERE a.id = $2
       AND (
         a.audience = 'all_students'
         OR a.group_id IN (SELECT group_id FROM group_members WHERE user_id = $1)
       )`,
    [user.id, id]
  )
  if (!rows[0]) throw new HttpError(404, 'Assignment not found')
  return rows[0]
}

export default router
