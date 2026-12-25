import { Router } from 'express'
import { z } from 'zod'
import { query, withTransaction } from '../db.js'
import { assertUuid, asyncHandler, HttpError, parse, publicStudent } from '../lib/http.js'
import {
  assertGroupLeader,
  assertGroupViewer,
  groupForStudent,
  isEnrolled,
  loadCourseForViewer,
  loadGroup,
} from '../lib/access.js'
import {
  loadGroupMembers,
  percent,
  submissionStatus,
} from '../lib/assignments.js'
import { listPendingInvites } from '../lib/invites.js'
import { findStudent } from '../lib/students.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const nameSchema = z.object({
  name: z.string().trim().min(2, 'Group name must be at least 2 characters').max(60, 'Group name is too long'),
})

const lookupSchema = z.object({
  email: z.string().trim().max(160).optional().or(z.literal('')),
  studentId: z.string().trim().max(20).optional().or(z.literal('')),
})

// Routes under /api/courses/:id/groups
export const courseGroups = Router({ mergeParams: true })
courseGroups.use(requireAuth)

courseGroups.get(
  '/',
  asyncHandler(async (req, res) => {
    const { course, isProfessor } = await loadCourseForViewer(req.params.id, req.user)

    if (isProfessor) {
      const { rows } = await query(
        `SELECT g.id, g.name, g.creator_id, g.created_at, leader.name AS leader_name,
                COALESCE((
                  SELECT json_agg(json_build_object(
                           'id', u.id, 'name', u.name, 'studentId', u.student_id,
                           'email', u.email, 'isLeader', u.id = g.creator_id
                         ) ORDER BY (u.id = g.creator_id) DESC, u.name)
                  FROM group_members gm
                  JOIN users u ON u.id = gm.user_id
                  WHERE gm.group_id = g.id
                ), '[]'::json) AS members,
                (SELECT count(*)::int FROM assignments a
                  WHERE a.course_id = $1 AND a.submission_type = 'group'
                    AND (
                      a.group_targeting = 'all'
                      OR EXISTS (
                        SELECT 1 FROM assignment_groups ag
                        WHERE ag.assignment_id = a.id AND ag.group_id = g.id
                      )
                    )) AS assignment_count,
                (SELECT count(*)::int FROM submissions s
                   JOIN assignments a ON a.id = s.assignment_id
                  WHERE s.group_id = g.id AND a.course_id = $1 AND a.submission_type = 'group'
                    AND (
                      a.group_targeting = 'all'
                      OR EXISTS (
                        SELECT 1 FROM assignment_groups ag
                        WHERE ag.assignment_id = a.id AND ag.group_id = g.id
                      )
                    )) AS submitted_count
         FROM groups g
         JOIN users leader ON leader.id = g.creator_id
         WHERE g.course_id = $1
         ORDER BY g.name`,
        [course.id]
      )

      res.json({
        groups: rows.map((row) => ({
          id: row.id,
          name: row.name,
          leaderId: row.creator_id,
          leaderName: row.leader_name,
          createdAt: row.created_at,
          memberCount: row.members.length,
          members: row.members,
          progress: {
            submitted: row.submitted_count,
            total: row.assignment_count,
            percent: percent(row.submitted_count, row.assignment_count),
          },
        })),
      })
      return
    }

    const group = await groupForStudent(course.id, req.user.id)
    const groupCount = await query(`SELECT count(*)::int AS count FROM groups WHERE course_id = $1`, [course.id])
    if (!group) {
      res.json({ group: null, groupCount: groupCount.rows[0].count })
      return
    }
    const members = await loadGroupMembers(group.id)
    res.json({
      group: {
        id: group.id,
        name: group.name,
        leaderId: group.creator_id,
        leaderName: group.leader_name,
        createdAt: group.created_at,
        isLeader: group.creator_id === req.user.id,
        memberCount: members.length,
        members,
      },
      groupCount: groupCount.rows[0].count,
    })
  })
)

courseGroups.post(
  '/',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const { course } = await loadCourseForViewer(req.params.id, req.user)
    const { name } = parse(nameSchema, req.body)

    if (await groupForStudent(course.id, req.user.id)) {
      throw new HttpError(409, 'You are already in a group for this course')
    }

    try {
      const result = await withTransaction(async (run) => {
        const inserted = await run(
          `INSERT INTO groups (name, course_id, creator_id)
           VALUES ($1, $2, $3)
           RETURNING id, name, course_id, creator_id, created_at`,
          [name, course.id, req.user.id]
        )
        await run(`INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)`, [
          inserted.rows[0].id,
          req.user.id,
        ])
        return inserted.rows[0]
      })
      res.status(201).json({
        group: {
          id: result.id,
          name: result.name,
          courseId: result.course_id,
          leaderId: result.creator_id,
          createdAt: result.created_at,
        },
      })
    } catch (error) {
      if (error.code === '23505') {
        throw new HttpError(409, 'A group with that name already exists in this course')
      }
      throw error
    }
  })
)

// Routes under /api/groups
const groups = Router()
groups.use(requireAuth)

async function pendingInvitesForGroup(groupId) {
  const { rows } = await query(
    `SELECT i.id, i.created_at, u.id AS user_id, u.name, u.email, u.student_id
     FROM group_invites i
     JOIN users u ON u.id = i.invitee_id
     WHERE i.group_id = $1 AND i.status = 'pending'
     ORDER BY i.created_at`,
    [groupId]
  )
  return rows.map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    student: { id: row.user_id, name: row.name, email: row.email, studentId: row.student_id },
  }))
}

async function existingGroupConflict(studentId, courseId, exceptGroupId = null) {
  const { rows } = await query(
    `SELECT g.id, g.name
     FROM groups g
     JOIN group_members gm ON gm.group_id = g.id
     WHERE g.course_id = $1 AND gm.user_id = $2
       AND ($3::uuid IS NULL OR g.id <> $3::uuid)
     LIMIT 1`,
    [courseId, studentId, exceptGroupId]
  )
  return rows[0] || null
}

groups.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const group = await loadGroup(req.params.id)
    const viewer = await assertGroupViewer(group, req.user)
    const members = await loadGroupMembers(group.id)
    const canManage = viewer.isLeader || viewer.isProfessor

    const invites = canManage ? await pendingInvitesForGroup(group.id) : []

    const assignmentsResult = await query(
      `SELECT a.id, a.title, a.description, a.due_at, s.confirmed_at, cu.name AS confirmed_by_name
       FROM assignments a
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.group_id = $2
       LEFT JOIN users cu ON cu.id = s.confirmed_by
       WHERE a.course_id = $1 AND a.submission_type = 'group'
         AND (
           a.group_targeting = 'all'
           OR EXISTS (
             SELECT 1 FROM assignment_groups ag
             WHERE ag.assignment_id = a.id AND ag.group_id = $2
           )
         )
       ORDER BY a.due_at`,
      [group.course_id, group.id]
    )
    const assignments = assignmentsResult.rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      dueAt: row.due_at,
      status: submissionStatus(row.due_at, row.confirmed_at),
      submittedAt: row.confirmed_at || null,
      submittedByName: row.confirmed_by_name || null,
    }))
    const submitted = assignments.filter((item) => item.status === 'submitted').length

    res.json({
      group: {
        id: group.id,
        name: group.name,
        courseId: group.course_id,
        courseCode: group.course_code,
        courseTitle: group.course_title,
        leaderId: group.creator_id,
        leaderName: group.leader_name,
        createdAt: group.created_at,
        isLeader: viewer.isLeader,
        isMember: viewer.isMember,
        isProfessor: viewer.isProfessor,
        canManage,
        members,
        pendingInvites: invites,
        assignments,
        progress: {
          submitted,
          total: assignments.length,
          percent: percent(submitted, assignments.length),
        },
      },
    })
  })
)

groups.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const group = await loadGroup(req.params.id)
    assertGroupLeader(group, req.user)
    const { name } = parse(nameSchema, req.body)
    try {
      await query(`UPDATE groups SET name = $1, updated_at = now() WHERE id = $2`, [name, group.id])
    } catch (error) {
      if (error.code === '23505') {
        throw new HttpError(409, 'A group with that name already exists in this course')
      }
      throw error
    }
    res.json({ ok: true })
  })
)

groups.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const group = await loadGroup(req.params.id)
    assertGroupLeader(group, req.user)
    await query(`DELETE FROM groups WHERE id = $1`, [group.id])
    res.json({ ok: true })
  })
)

groups.post(
  '/:id/members',
  asyncHandler(async (req, res) => {
    const group = await loadGroup(req.params.id)
    assertGroupLeader(group, req.user)
    const input = parse(lookupSchema, req.body)
    const student = await findStudent(input, query)

    if (!(await isEnrolled(group.course_id, student.id))) {
      throw new HttpError(400, 'That student is not enrolled in this course')
    }
    if (await existingGroupConflict(student.id, group.course_id, group.id)) {
      throw new HttpError(409, 'That student is already in another group for this course')
    }
    if (await existingGroupConflict(student.id, group.course_id)) {
      throw new HttpError(409, 'That student is already in this group')
    }

    await withTransaction(async (run) => {
      await run(
        `INSERT INTO group_members (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [group.id, student.id]
      )
      await run(
        `UPDATE group_invites
         SET status = 'accepted', responded_at = now()
         WHERE group_id = $1 AND invitee_id = $2 AND status = 'pending'`,
        [group.id, student.id]
      )
    })

    res.status(201).json({ member: publicStudent(student) })
  })
)

groups.post(
  '/:id/invites',
  asyncHandler(async (req, res) => {
    const group = await loadGroup(req.params.id)
    assertGroupLeader(group, req.user)
    const input = parse(lookupSchema, req.body)
    const student = await findStudent(input, query)

    if (!(await isEnrolled(group.course_id, student.id))) {
      throw new HttpError(400, 'That student is not enrolled in this course')
    }
    if (await existingGroupConflict(student.id, group.course_id)) {
      throw new HttpError(409, 'That student is already in a group for this course')
    }

    const pending = await query(
      `SELECT id FROM group_invites
       WHERE group_id = $1 AND invitee_id = $2 AND status = 'pending'`,
      [group.id, student.id]
    )
    if (pending.rows[0]) {
      throw new HttpError(409, 'That student already has a pending invite to this group')
    }

    const { rows } = await query(
      `INSERT INTO group_invites (group_id, inviter_id, invitee_id)
       VALUES ($1, $2, $3)
       RETURNING id, created_at`,
      [group.id, req.user.id, student.id]
    )
    res.status(201).json({
      invite: {
        id: rows[0].id,
        createdAt: rows[0].created_at,
        student: publicStudent(student),
      },
    })
  })
)

groups.delete(
  '/:id/invites/:inviteId',
  asyncHandler(async (req, res) => {
    const group = await loadGroup(req.params.id)
    assertGroupLeader(group, req.user)
    const inviteId = assertUuid(req.params.inviteId, 'Invite not found')
    const { rowCount } = await query(
      `DELETE FROM group_invites WHERE id = $1 AND group_id = $2 AND status = 'pending'`,
      [inviteId, group.id]
    )
    if (!rowCount) throw new HttpError(404, 'Invite not found')
    res.json({ ok: true })
  })
)

groups.delete(
  '/:id/members/:userId',
  asyncHandler(async (req, res) => {
    const group = await loadGroup(req.params.id)
    assertGroupLeader(group, req.user)
    const userId = assertUuid(req.params.userId, 'That student is not in the group')

    if (userId === group.creator_id) {
      throw new HttpError(400, 'The leader cannot be removed. Delete the group instead.')
    }
    const { rowCount } = await query(
      `DELETE FROM group_members WHERE group_id = $1 AND user_id = $2`,
      [group.id, userId]
    )
    if (!rowCount) throw new HttpError(404, 'That student is not in the group')
    res.json({ ok: true })
  })
)

groups.post(
  '/:id/leave',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const group = await loadGroup(req.params.id)
    if (group.creator_id === req.user.id) {
      throw new HttpError(400, 'As the leader, delete the group instead of leaving it')
    }
    const { rowCount } = await query(
      `DELETE FROM group_members WHERE group_id = $1 AND user_id = $2`,
      [group.id, req.user.id]
    )
    if (!rowCount) throw new HttpError(404, 'You are not in that group')
    res.json({ ok: true })
  })
)

// Routes under /api/invites
export const invites = Router()
invites.use(requireAuth)

invites.get(
  '/',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    res.json({ invites: await listPendingInvites(req.user.id) })
  })
)

async function loadInviteForInvitee(inviteId, inviteeId) {
  const id = assertUuid(inviteId, 'Invite not found')
  const { rows } = await query(
    `SELECT i.id, i.group_id, g.course_id
     FROM group_invites i
     JOIN groups g ON g.id = i.group_id
     WHERE i.id = $1 AND i.invitee_id = $2 AND i.status = 'pending'`,
    [id, inviteeId]
  )
  if (!rows[0]) throw new HttpError(404, 'Invite not found')
  return rows[0]
}

invites.post(
  '/:id/accept',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const invite = await loadInviteForInvitee(req.params.id, req.user.id)

    if (!(await isEnrolled(invite.course_id, req.user.id))) {
      throw new HttpError(403, 'You need to be enrolled in this course to join its groups')
    }
    if (await existingGroupConflict(req.user.id, invite.course_id)) {
      throw new HttpError(409, 'You are already in a group for this course')
    }

    await withTransaction(async (run) => {
      await run(
        `INSERT INTO group_members (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [invite.group_id, req.user.id]
      )
      await run(
        `UPDATE group_invites SET status = 'accepted', responded_at = now()
         WHERE id = $1 AND status = 'pending'`,
        [invite.id]
      )
      await run(
        `UPDATE group_invites i
         SET status = 'declined', responded_at = now()
         FROM groups g
         WHERE g.id = i.group_id AND i.invitee_id = $1
           AND g.course_id = $2 AND i.status = 'pending'`,
        [req.user.id, invite.course_id]
      )
    })

    res.json({ ok: true, groupId: invite.group_id })
  })
)

invites.post(
  '/:id/decline',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const invite = await loadInviteForInvitee(req.params.id, req.user.id)
    await query(
      `UPDATE group_invites SET status = 'declined', responded_at = now()
       WHERE id = $1 AND status = 'pending'`,
      [invite.id]
    )
    res.json({ ok: true })
  })
)

invites.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const inviteId = assertUuid(req.params.id, 'Invite not found')
    const { rows } = await query(
      `SELECT i.id, g.creator_id
       FROM group_invites i
       JOIN groups g ON g.id = i.group_id
       WHERE i.id = $1 AND i.status = 'pending'`,
      [inviteId]
    )
    const invite = rows[0]
    if (!invite) throw new HttpError(404, 'Invite not found')
    if (invite.creator_id !== req.user.id) {
      throw new HttpError(403, 'Only the group leader can cancel an invite')
    }
    await query(`DELETE FROM group_invites WHERE id = $1`, [invite.id])
    res.json({ ok: true })
  })
)

export default groups
