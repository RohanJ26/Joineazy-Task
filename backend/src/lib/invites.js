import { query } from '../db.js'

export async function listPendingInvites(studentId) {
  const { rows } = await query(
    `SELECT i.id, i.created_at,
            g.id AS group_id, g.name AS group_name, g.course_id,
            c.code AS course_code, c.title AS course_title,
            u.name AS inviter_name,
            (SELECT count(*)::int FROM group_members gm WHERE gm.group_id = g.id) AS member_count
     FROM group_invites i
     JOIN groups g ON g.id = i.group_id
     JOIN courses c ON c.id = g.course_id
     JOIN users u ON u.id = i.inviter_id
     WHERE i.invitee_id = $1 AND i.status = 'pending'
     ORDER BY i.created_at DESC`,
    [studentId]
  )

  return rows.map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    groupId: row.group_id,
    groupName: row.group_name,
    courseId: row.course_id,
    courseCode: row.course_code,
    courseTitle: row.course_title,
    inviterName: row.inviter_name,
    memberCount: row.member_count,
  }))
}
