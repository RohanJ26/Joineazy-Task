import { Router } from 'express'
import { query } from '../db.js'
import { asyncHandler } from '../lib/http.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

router.get(
  '/student/home',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const personal = await query(
      `SELECT
         (SELECT count(*)::int FROM assignments WHERE audience = 'all_students') AS total,
         (SELECT count(*)::int
            FROM submissions s
            JOIN assignments a ON a.id = s.assignment_id
           WHERE a.audience = 'all_students' AND s.user_id = $1) AS confirmed`,
      [req.user.id]
    )
    const assignments = await query(
      `SELECT a.id, a.title, a.due_at, a.onedrive_url, s.confirmed_at, cu.name AS confirmed_by_name
       FROM assignments a
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.user_id = $1
       LEFT JOIN users cu ON cu.id = s.confirmed_by
       WHERE a.audience = 'all_students'
       ORDER BY a.due_at`,
      [req.user.id]
    )
    const groups = await query(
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
       ORDER BY g.name`,
      [req.user.id]
    )
    const invites = await query(
      `SELECT i.id, i.created_at, g.id AS group_id, g.name AS group_name, u.name AS inviter_name
       FROM group_invites i
       JOIN groups g ON g.id = i.group_id
       JOIN users u ON u.id = i.inviter_id
       WHERE i.invitee_id = $1 AND i.status = 'pending'
       ORDER BY i.created_at DESC`,
      [req.user.id]
    )

    res.json({
      personal: personal.rows[0],
      assignments: assignments.rows.map((row) => ({
        id: row.id,
        title: row.title,
        dueAt: row.due_at,
        oneDriveUrl: row.onedrive_url,
        audience: 'all_students',
        confirmed: Boolean(row.confirmed_at),
        confirmedAt: row.confirmed_at,
        confirmedByName: row.confirmed_by_name,
      })),
      groups: groups.rows.map((row) => ({
        id: row.id,
        name: row.name,
        creatorName: row.creator_name,
        isOwner: row.creator_id === req.user.id,
        memberCount: row.member_count,
        progress: { confirmed: row.confirmed, total: row.total },
      })),
      invites: invites.rows.map((row) => ({
        id: row.id,
        createdAt: row.created_at,
        groupId: row.group_id,
        groupName: row.group_name,
        inviterName: row.inviter_name,
      })),
    })
  })
)

router.get(
  '/admin/home',
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const counts = await query(
      `SELECT
         (SELECT count(*)::int FROM users WHERE role = 'student') AS students,
         (SELECT count(*)::int FROM groups) AS groups,
         (SELECT count(*)::int FROM assignments) AS assignments,
         (SELECT count(*)::int FROM users u
           WHERE u.role = 'student'
             AND NOT EXISTS (SELECT 1 FROM group_members m WHERE m.user_id = u.id)) AS students_without_group,
         (SELECT count(*)::int FROM group_invites WHERE status = 'pending') AS pending_invites`
    )
    const assignments = await query(
      `SELECT a.id, a.title, a.due_at, a.audience, g.name AS group_name,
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
              END AS confirmed,
              CASE
                WHEN a.audience = 'group' THEN 1
                ELSE (SELECT count(*)::int FROM users WHERE role = 'student')
              END AS total
       FROM assignments a
       LEFT JOIN groups g ON g.id = a.group_id
       ORDER BY a.due_at`
    )
    const row = counts.rows[0]
    res.json({
      counts: {
        students: row.students,
        groups: row.groups,
        assignments: row.assignments,
        studentsWithoutGroup: row.students_without_group,
        pendingInvites: row.pending_invites,
      },
      assignments: assignments.rows.map((item) => ({
        id: item.id,
        title: item.title,
        dueAt: item.due_at,
        audience: item.audience,
        groupName: item.group_name,
        progress: { confirmed: item.confirmed, total: item.total },
      })),
    })
  })
)

router.get(
  '/admin/groups',
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const { rows } = await query(
      `SELECT g.id, g.name, g.created_at, u.name AS creator_name,
              (SELECT count(*)::int FROM group_members m WHERE m.group_id = g.id) AS member_count,
              (SELECT count(*)::int FROM group_invites i WHERE i.group_id = g.id AND i.status = 'pending') AS pending_invites,
              (SELECT count(*)::int FROM assignments a WHERE a.group_id = g.id) AS total,
              (SELECT count(*)::int
                 FROM submissions s
                 JOIN assignments a ON a.id = s.assignment_id
                WHERE a.group_id = g.id AND s.group_id = g.id) AS confirmed,
              COALESCE(
                (SELECT json_agg(json_build_object(
                    'id', su.id,
                    'name', su.name,
                    'email', su.email,
                    'studentId', su.student_id,
                    'isOwner', su.id = g.creator_id
                  ) ORDER BY (su.id = g.creator_id) DESC, su.name)
                 FROM group_members sm
                 JOIN users su ON su.id = sm.user_id
                 WHERE sm.group_id = g.id),
                '[]'::json
              ) AS members
       FROM groups g
       JOIN users u ON u.id = g.creator_id
       ORDER BY g.name`
    )
    res.json({
      groups: rows.map((row) => ({
        id: row.id,
        name: row.name,
        creatorName: row.creator_name,
        createdAt: row.created_at,
        memberCount: row.member_count,
        pendingInvites: row.pending_invites,
        progress: { confirmed: row.confirmed, total: row.total },
        members: row.members,
      })),
    })
  })
)

export default router
