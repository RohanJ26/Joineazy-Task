import { query } from '../db.js'

export function submissionStatus(dueAt, confirmedAt, now = Date.now()) {
  if (confirmedAt) return 'submitted'
  return new Date(dueAt).getTime() < now ? 'overdue' : 'pending'
}

export function percent(submitted, total) {
  return total > 0 ? Math.round((submitted / total) * 100) : 0
}

// Every assignment a student can see, joined with their own submission state.
// For group assignments the submission is looked up through the student's group
// in that course, so a leader's acknowledgment is reflected for every member.
export async function loadStudentAssignments(studentId, courseId = null) {
  const { rows } = await query(
    `SELECT a.id, a.course_id, a.title, a.description, a.due_at, a.onedrive_url,
            a.submission_type, a.group_targeting, a.created_by, a.created_at, a.updated_at,
            c.code AS course_code, c.title AS course_title,
            s.confirmed_at, s.confirmed_by, cu.name AS confirmed_by_name,
            g.id AS group_id, g.name AS group_name, g.creator_id AS group_leader_id,
            leader.name AS group_leader_name,
            (SELECT count(*)::int FROM group_members gm WHERE gm.group_id = g.id) AS group_member_count
     FROM assignments a
     JOIN courses c ON c.id = a.course_id
     JOIN course_enrollments ce ON ce.course_id = c.id AND ce.student_id = $1
     LEFT JOIN LATERAL (
       SELECT gr.id, gr.name, gr.creator_id
       FROM groups gr
       JOIN group_members gm ON gm.group_id = gr.id
       WHERE gm.user_id = $1 AND gr.course_id = c.id
       ORDER BY gm.joined_at
       LIMIT 1
     ) g ON true
     LEFT JOIN users leader ON leader.id = g.creator_id
     LEFT JOIN submissions s ON s.assignment_id = a.id
       AND (
         (a.submission_type = 'individual' AND s.user_id = $1)
         OR (a.submission_type = 'group' AND g.id IS NOT NULL AND s.group_id = g.id)
       )
     LEFT JOIN users cu ON cu.id = s.confirmed_by
     WHERE ($2::uuid IS NULL OR a.course_id = $2::uuid)
       AND (
         a.submission_type <> 'group'
         OR a.group_targeting = 'all'
         OR (
           g.id IS NOT NULL
           AND EXISTS (
             SELECT 1 FROM assignment_groups ag
             WHERE ag.assignment_id = a.id AND ag.group_id = g.id
           )
         )
       )
     ORDER BY a.due_at`,
    [studentId, courseId]
  )
  return rows.map((row) => mapStudentAssignment(row, studentId))
}

export function mapStudentAssignment(row, studentId) {
  const status = submissionStatus(row.due_at, row.confirmed_at)
  const isGroup = row.submission_type === 'group'
  const hasGroup = Boolean(row.group_id)
  const isLeader = row.group_leader_id === studentId
  let blockedReason = null
  if (status !== 'submitted') {
    if (isGroup && !hasGroup) blockedReason = 'no_group'
    else if (isGroup && !isLeader) blockedReason = 'not_leader'
  }

  return {
    id: row.id,
    courseId: row.course_id,
    courseCode: row.course_code,
    courseTitle: row.course_title,
    title: row.title,
    description: row.description,
    dueAt: row.due_at,
    oneDriveUrl: row.onedrive_url,
    submissionType: row.submission_type,
    groupTargeting: row.group_targeting || 'all',
    status,
    submitted: status === 'submitted',
    submittedAt: row.confirmed_at || null,
    submittedById: row.confirmed_by || null,
    submittedByName: row.confirmed_by_name || null,
    group: hasGroup
      ? {
          id: row.group_id,
          name: row.group_name,
          leaderId: row.group_leader_id,
          leaderName: row.group_leader_name,
          memberCount: row.group_member_count,
          isLeader,
        }
      : null,
    canAcknowledge: status !== 'submitted' && !blockedReason,
    blockedReason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

// Assignments of every course a professor teaches, with completion counts.
export async function loadProfessorAssignments(professorId, courseId = null) {
  const { rows } = await query(
    `SELECT a.id, a.course_id, a.title, a.description, a.due_at, a.onedrive_url,
            a.submission_type, a.group_targeting, a.created_at, a.updated_at,
            c.code AS course_code, c.title AS course_title,
            CASE WHEN a.submission_type = 'individual'
              THEN (SELECT count(*)::int FROM course_enrollments ce WHERE ce.course_id = a.course_id)
              WHEN a.group_targeting = 'selected'
              THEN (SELECT count(*)::int
                      FROM assignment_groups ag
                      JOIN groups g ON g.id = ag.group_id AND g.course_id = a.course_id
                     WHERE ag.assignment_id = a.id)
              ELSE (SELECT count(*)::int FROM groups g WHERE g.course_id = a.course_id)
            END AS total_targets,
            CASE WHEN a.submission_type = 'individual'
              THEN (SELECT count(*)::int
                      FROM submissions s
                      JOIN course_enrollments ce ON ce.course_id = a.course_id AND ce.student_id = s.user_id
                     WHERE s.assignment_id = a.id AND s.user_id IS NOT NULL)
              ELSE (SELECT count(*)::int
                      FROM submissions s
                      JOIN groups g ON g.id = s.group_id AND g.course_id = a.course_id
                     WHERE s.assignment_id = a.id AND s.group_id IS NOT NULL
                       AND (
                         a.group_targeting = 'all'
                         OR EXISTS (
                           SELECT 1 FROM assignment_groups ag
                           WHERE ag.assignment_id = a.id AND ag.group_id = g.id
                         )
                       ))
            END AS submitted_targets
     FROM assignments a
     JOIN courses c ON c.id = a.course_id
     WHERE c.professor_id = $1
       AND ($2::uuid IS NULL OR a.course_id = $2::uuid)
     ORDER BY a.due_at`,
    [professorId, courseId]
  )
  return rows.map(mapProfessorAssignment)
}

export function mapProfessorAssignment(row) {
  const submitted = row.submitted_targets
  const total = row.total_targets
  const remaining = Math.max(total - submitted, 0)
  const pastDue = new Date(row.due_at).getTime() < Date.now()

  return {
    id: row.id,
    courseId: row.course_id,
    courseCode: row.course_code,
    courseTitle: row.course_title,
    title: row.title,
    description: row.description,
    dueAt: row.due_at,
    oneDriveUrl: row.onedrive_url,
    submissionType: row.submission_type,
    groupTargeting: row.group_targeting || 'all',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    progress: {
      submitted,
      total,
      remaining,
      percent: percent(submitted, total),
      overdue: pastDue ? remaining : 0,
    },
    isPastDue: pastDue,
    isComplete: total > 0 && submitted >= total,
  }
}

export function summarizeProgress(assignments) {
  let submitted = 0
  let total = 0
  for (const assignment of assignments) {
    submitted += assignment.progress.submitted
    total += assignment.progress.total
  }
  return { submitted, total, percent: percent(submitted, total) }
}

// Individual assignment targets: every enrolled student with their submission state.
export async function loadIndividualTargets(assignment) {
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.student_id,
            s.confirmed_at, cu.name AS confirmed_by_name
     FROM course_enrollments ce
     JOIN users u ON u.id = ce.student_id
     LEFT JOIN LATERAL (
       SELECT confirmed_at, confirmed_by
       FROM submissions
       WHERE assignment_id = $2 AND user_id = u.id
       LIMIT 1
     ) s ON true
     LEFT JOIN users cu ON cu.id = s.confirmed_by
     WHERE ce.course_id = $1
     ORDER BY u.name`,
    [assignment.course_id, assignment.id]
  )

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    studentId: row.student_id,
    status: submissionStatus(assignment.due_at, row.confirmed_at),
    submittedAt: row.confirmed_at || null,
    submittedByName: row.confirmed_by_name || null,
  }))
}

// The groups a group assignment was given to, with each group's leader, members
// and whether the leader has acknowledged the submission. “All groups” covers
// every group in the course; “selected” covers only the picked groups.
export async function loadGroupTargets(assignment) {
  const { rows } = await query(
    `SELECT g.id, g.name, g.creator_id AS leader_id, leader.name AS leader_name,
            s.confirmed_at, cu.name AS confirmed_by_name,
            COALESCE((
              SELECT json_agg(json_build_object(
                       'id', mu.id,
                       'name', mu.name,
                       'studentId', mu.student_id,
                       'email', mu.email,
                       'isLeader', mu.id = g.creator_id
                     ) ORDER BY (mu.id = g.creator_id) DESC, mu.name)
              FROM group_members gm
              JOIN users mu ON mu.id = gm.user_id
              WHERE gm.group_id = g.id
            ), '[]'::json) AS members
     FROM groups g
     JOIN users leader ON leader.id = g.creator_id
     LEFT JOIN submissions s ON s.assignment_id = $2 AND s.group_id = g.id
     LEFT JOIN users cu ON cu.id = s.confirmed_by
     WHERE g.course_id = $1
       AND (
         $3::text = 'all'
         OR EXISTS (
           SELECT 1 FROM assignment_groups ag
           WHERE ag.assignment_id = $2 AND ag.group_id = g.id
         )
       )
     ORDER BY g.name`,
    [assignment.course_id, assignment.id, assignment.group_targeting || 'all']
  )

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    leaderId: row.leader_id,
    leaderName: row.leader_name,
    members: row.members,
    memberCount: row.members.length,
    status: submissionStatus(assignment.due_at, row.confirmed_at),
    submittedAt: row.confirmed_at || null,
    submittedByName: row.confirmed_by_name || null,
  }))
}

export async function loadAssignmentGroupIds(assignmentId) {
  const { rows } = await query(
    `SELECT group_id FROM assignment_groups WHERE assignment_id = $1 ORDER BY group_id`,
    [assignmentId]
  )
  return rows.map((row) => row.group_id)
}

export async function loadGroupMembers(groupId) {
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.student_id, gm.joined_at,
            (u.id = g.creator_id) AS is_leader
     FROM group_members gm
     JOIN users u ON u.id = gm.user_id
     JOIN groups g ON g.id = gm.group_id
     WHERE gm.group_id = $1
     ORDER BY is_leader DESC, u.name`,
    [groupId]
  )
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    studentId: row.student_id,
    joinedAt: row.joined_at,
    isLeader: row.is_leader,
  }))
}
