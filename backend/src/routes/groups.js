import { Router } from 'express'
import { z } from 'zod'
import { query, withTransaction } from '../db.js'
import { asyncHandler, HttpError } from '../lib/http.js'
import { findStudent } from '../lib/students.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()
const invites = Router()

router.use(requireAuth)
invites.use(requireAuth)

const nameSchema = z.object({
  name: z.string().trim().min(2, 'Group name must be at least 2 characters').max(60),
})

const lookupSchema = z.object({
  email: z.string().trim().email().optional().or(z.literal('')),
  studentId: z.string().trim().max(20).optional().or(z.literal('')),
})

function parse(schema, body) {
  const result = schema.safeParse(body)
  if (!result.success) {
    throw new HttpError(400, result.error.issues[0]?.message || 'Check the form and try again')
  }
  return result.data
}

async function loadGroup(id) {
  const { rows } = await query(
    `SELECT g.id, g.name, g.creator_id, g.created_at, u.name AS creator_name
     FROM groups g
     JOIN users u ON u.id = g.creator_id
     WHERE g.id = $1`,
    [id]
  )
  if (!rows[0]) throw new HttpError(404, 'Group not found')
  return rows[0]
}

async function membership(groupId, userId) {
  const { rows } = await query(
    `SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2`,
    [groupId, userId]
  )
  return Boolean(rows[0])
}

function mapMember(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    studentId: row.student_id,
    joinedAt: row.joined_at,
    isOwner: row.is_owner,
  }
}

router.post(
  '/',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const { name } = parse(nameSchema, req.body)
    const group = await withTransaction(async (run) => {
      const inserted = await run(
        `INSERT INTO groups (name, creator_id)
         VALUES ($1, $2)
         RETURNING id, name, creator_id, created_at`,
        [name, req.user.id]
      )
      await run(
        `INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)`,
        [inserted.rows[0].id, req.user.id]
      )
      return inserted.rows[0]
    })
    res.status(201).json({
      id: group.id,
      name: group.name,
      creatorId: group.creator_id,
      createdAt: group.created_at,
    })
  })
)

router.get(
  '/',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT g.id, g.name, g.creator_id, u.name AS creator_name,
              (SELECT count(*)::int FROM group_members gm WHERE gm.group_id = g.id) AS member_count,
              (SELECT count(*)::int FROM assignments a WHERE a.group_id = g.id) AS total,
              (SELECT count(*)::int
                 FROM submissions s
                 JOIN assignments a ON a.id = s.assignment_id
                WHERE a.group_id = g.id AND s.group_id = g.id) AS confirmed
       FROM groups g
       JOIN group_members me ON me.group_id = g.id AND me.user_id = $1
       JOIN users u ON u.id = g.creator_id
       ORDER BY g.created_at DESC`,
      [req.user.id]
    )
    res.json({
      groups: rows.map((row) => ({
        id: row.id,
        name: row.name,
        creatorId: row.creator_id,
        creatorName: row.creator_name,
        isOwner: row.creator_id === req.user.id,
        memberCount: row.member_count,
        progress: { confirmed: row.confirmed, total: row.total },
      })),
    })
  })
)

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const group = await loadGroup(req.params.id)
    const isMember = await membership(group.id, req.user.id)
    const isOwner = group.creator_id === req.user.id
    if (req.user.role !== 'admin' && !isMember) {
      throw new HttpError(404, 'Group not found')
    }

    const members = await query(
      `SELECT u.id, u.name, u.email, u.student_id, m.joined_at,
              (u.id = $2) AS is_owner
       FROM group_members m
       JOIN users u ON u.id = m.user_id
       WHERE m.group_id = $1
       ORDER BY is_owner DESC, u.name`,
      [group.id, group.creator_id]
    )

    const assignments = await query(
      `SELECT a.id, a.title, a.description, a.due_at, a.onedrive_url, a.audience,
              a.group_id, a.created_at, a.updated_at,
              s.confirmed_at, cu.name AS confirmed_by_name
       FROM assignments a
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.group_id = a.group_id
       LEFT JOIN users cu ON cu.id = s.confirmed_by
       WHERE a.group_id = $1
       ORDER BY a.due_at`,
      [group.id]
    )

    let pendingInvites = []
    if (isOwner || req.user.role === 'admin') {
      const invitesResult = await query(
        `SELECT i.id, i.created_at, u.id AS user_id, u.name, u.email, u.student_id
         FROM group_invites i
         JOIN users u ON u.id = i.invitee_id
         WHERE i.group_id = $1 AND i.status = 'pending'
         ORDER BY i.created_at`,
        [group.id]
      )
      pendingInvites = invitesResult.rows.map((row) => ({
        id: row.id,
        createdAt: row.created_at,
        student: {
          id: row.user_id,
          name: row.name,
          email: row.email,
          studentId: row.student_id,
        },
      }))
    }

    const confirmed = assignments.rows.filter((row) => row.confirmed_at).length
    res.json({
      id: group.id,
      name: group.name,
      creatorId: group.creator_id,
      creatorName: group.creator_name,
      createdAt: group.created_at,
      isOwner,
      isMember,
      progress: { confirmed, total: assignments.rows.length },
      members: members.rows.map(mapMember),
      pendingInvites,
      assignments: assignments.rows.map((row) => ({
        id: row.id,
        title: row.title,
        description: row.description,
        dueAt: row.due_at,
        oneDriveUrl: row.onedrive_url,
        audience: row.audience,
        groupId: row.group_id,
        groupName: group.name,
        confirmed: Boolean(row.confirmed_at),
        confirmedAt: row.confirmed_at,
        confirmedByName: row.confirmed_by_name,
      })),
    })
  })
)

async function addMember(group, studentId) {
  await withTransaction(async (run) => {
    await run(
      `INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)`,
      [group.id, studentId]
    )
    await run(
      `UPDATE group_invites
       SET status = 'accepted', responded_at = now()
       WHERE group_id = $1 AND invitee_id = $2 AND status = 'pending'`,
      [group.id, studentId]
    )
  })
}

router.post(
  '/:id/members',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const group = await loadGroup(req.params.id)
    if (group.creator_id !== req.user.id) {
      throw new HttpError(403, 'Only the group owner can add members')
    }
    const input = parse(lookupSchema, req.body)
    const student = await findStudent(input, query)
    if (await membership(group.id, student.id)) {
      throw new HttpError(409, 'That student is already in the group')
    }
    await addMember(group, student.id)
    res.status(201).json({ member: publicStudent(student) })
  })
)

router.post(
  '/:id/invites',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const group = await loadGroup(req.params.id)
    if (group.creator_id !== req.user.id) {
      throw new HttpError(403, 'Only the group owner can invite students')
    }
    const input = parse(lookupSchema, req.body)
    const student = await findStudent(input, query)
    if (await membership(group.id, student.id)) {
      throw new HttpError(409, 'That student is already in the group')
    }
    const pending = await query(
      `SELECT id FROM group_invites
       WHERE group_id = $1 AND invitee_id = $2 AND status = 'pending'`,
      [group.id, student.id]
    )
    if (pending.rows[0]) {
      throw new HttpError(409, 'That student already has a pending invite')
    }
    const { rows } = await query(
      `INSERT INTO group_invites (group_id, inviter_id, invitee_id)
       VALUES ($1, $2, $3)
       RETURNING id, created_at`,
      [group.id, req.user.id, student.id]
    )
    res.status(201).json({
      id: rows[0].id,
      createdAt: rows[0].created_at,
      student: publicStudent(student),
    })
  })
)

router.delete(
  '/:id/members/:userId',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const group = await loadGroup(req.params.id)
    if (group.creator_id !== req.user.id) {
      throw new HttpError(403, 'Only the group owner can remove members')
    }
    if (req.params.userId === group.creator_id) {
      throw new HttpError(400, 'The owner stays in the group until it is deleted')
    }
    const { rowCount } = await query(
      `DELETE FROM group_members WHERE group_id = $1 AND user_id = $2`,
      [group.id, req.params.userId]
    )
    if (!rowCount) throw new HttpError(404, 'That student is not in the group')
    res.json({ ok: true })
  })
)

router.post(
  '/:id/leave',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const group = await loadGroup(req.params.id)
    if (group.creator_id === req.user.id) {
      throw new HttpError(400, 'Delete the group if you want to leave it as the owner')
    }
    const { rowCount } = await query(
      `DELETE FROM group_members WHERE group_id = $1 AND user_id = $2`,
      [group.id, req.user.id]
    )
    if (!rowCount) throw new HttpError(404, 'You are not in that group')
    res.json({ ok: true })
  })
)

router.delete(
  '/:id',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const group = await loadGroup(req.params.id)
    if (group.creator_id !== req.user.id) {
      throw new HttpError(403, 'Only the group owner can delete the group')
    }
    await query(`DELETE FROM groups WHERE id = $1`, [group.id])
    res.json({ ok: true })
  })
)

invites.get(
  '/',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT i.id, i.created_at, g.id AS group_id, g.name AS group_name, u.name AS inviter_name
       FROM group_invites i
       JOIN groups g ON g.id = i.group_id
       JOIN users u ON u.id = i.inviter_id
       WHERE i.invitee_id = $1 AND i.status = 'pending'
       ORDER BY i.created_at DESC`,
      [req.user.id]
    )
    res.json({
      invites: rows.map((row) => ({
        id: row.id,
        createdAt: row.created_at,
        groupId: row.group_id,
        groupName: row.group_name,
        inviterName: row.inviter_name,
      })),
    })
  })
)

invites.post(
  '/:id/accept',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const invite = await loadPendingInvite(req.params.id, req.user.id)
    await withTransaction(async (run) => {
      await run(
        `INSERT INTO group_members (group_id, user_id)
         VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [invite.group_id, req.user.id]
      )
      await run(
        `UPDATE group_invites
         SET status = 'accepted', responded_at = now()
         WHERE id = $1 AND status = 'pending'`,
        [invite.id]
      )
    })
    res.json({ ok: true, groupId: invite.group_id })
  })
)

invites.post(
  '/:id/decline',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const invite = await loadPendingInvite(req.params.id, req.user.id)
    await query(
      `UPDATE group_invites
       SET status = 'declined', responded_at = now()
       WHERE id = $1`,
      [invite.id]
    )
    res.json({ ok: true })
  })
)

invites.delete(
  '/:id',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT i.id, g.creator_id
       FROM group_invites i
       JOIN groups g ON g.id = i.group_id
       WHERE i.id = $1 AND i.status = 'pending'`,
      [req.params.id]
    )
    const invite = rows[0]
    if (!invite) throw new HttpError(404, 'Invite not found')
    if (invite.creator_id !== req.user.id) {
      throw new HttpError(403, 'Only the group owner can cancel an invite')
    }
    await query(`DELETE FROM group_invites WHERE id = $1`, [invite.id])
    res.json({ ok: true })
  })
)

function publicStudent(student) {
  return {
    id: student.id,
    name: student.name,
    email: student.email,
    studentId: student.student_id,
  }
}

async function loadPendingInvite(id, inviteeId) {
  const { rows } = await query(
    `SELECT id, group_id
     FROM group_invites
     WHERE id = $1 AND invitee_id = $2 AND status = 'pending'`,
    [id, inviteeId]
  )
  if (!rows[0]) throw new HttpError(404, 'Invite not found')
  return rows[0]
}

export { invites }
export default router
