import { query } from '../db.js'
import { assertUuid, HttpError } from './http.js'

export async function loadCourse(id) {
  assertUuid(id, 'Course not found')
  const { rows } = await query(
    `SELECT c.id, c.code, c.title, c.description, c.term, c.professor_id, c.created_at, c.updated_at,
            u.name AS professor_name, u.email AS professor_email
     FROM courses c
     JOIN users u ON u.id = c.professor_id
     WHERE c.id = $1`,
    [id]
  )
  if (!rows[0]) throw new HttpError(404, 'Course not found')
  return rows[0]
}

export function assertProfessorOwns(course, user) {
  if (user.role !== 'admin' || course.professor_id !== user.id) {
    throw new HttpError(403, 'You can only manage courses you teach')
  }
}

export async function isEnrolled(courseId, studentId) {
  const { rows } = await query(
    `SELECT 1 FROM course_enrollments WHERE course_id = $1 AND student_id = $2`,
    [courseId, studentId]
  )
  return Boolean(rows[0])
}

export async function assertEnrolled(courseId, studentId) {
  if (!(await isEnrolled(courseId, studentId))) {
    throw new HttpError(403, 'You are not enrolled in this course')
  }
}

// Resolves a course for any signed-in user: professors only reach the courses they
// teach, students only reach the courses they are enrolled in. Missing and
// forbidden courses look the same so course IDs cannot be probed.
export async function loadCourseForViewer(courseId, user) {
  const course = await loadCourse(courseId)
  if (user.role === 'admin') {
    if (course.professor_id !== user.id) throw new HttpError(404, 'Course not found')
    return { course, isProfessor: true }
  }
  if (!(await isEnrolled(course.id, user.id))) throw new HttpError(404, 'Course not found')
  return { course, isProfessor: false }
}

export async function groupForStudent(courseId, studentId) {
  const { rows } = await query(
    `SELECT g.id, g.name, g.course_id, g.creator_id, g.created_at,
            u.name AS leader_name
     FROM groups g
     JOIN group_members gm ON gm.group_id = g.id AND gm.user_id = $2
     JOIN users u ON u.id = g.creator_id
     WHERE g.course_id = $1
     ORDER BY gm.joined_at
     LIMIT 1`,
    [courseId, studentId]
  )
  return rows[0] || null
}

export async function loadGroup(id) {
  assertUuid(id, 'Group not found')
  const { rows } = await query(
    `SELECT g.id, g.name, g.course_id, g.creator_id, g.created_at, g.updated_at,
            leader.name AS leader_name,
            c.code AS course_code, c.title AS course_title, c.professor_id
     FROM groups g
     JOIN users leader ON leader.id = g.creator_id
     JOIN courses c ON c.id = g.course_id
     WHERE g.id = $1`,
    [id]
  )
  if (!rows[0]) throw new HttpError(404, 'Group not found')
  return rows[0]
}

export async function groupMembership(groupId, userId) {
  const { rows } = await query(
    `SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2`,
    [groupId, userId]
  )
  return Boolean(rows[0])
}

export async function assertGroupViewer(group, user) {
  if (user.role === 'admin') {
    if (group.professor_id !== user.id) throw new HttpError(404, 'Group not found')
    return { isProfessor: true, isMember: false, isLeader: false }
  }
  const isMember = await groupMembership(group.id, user.id)
  if (!isMember) throw new HttpError(404, 'Group not found')
  return { isProfessor: false, isMember, isLeader: group.creator_id === user.id }
}

export function assertGroupLeader(group, user) {
  if (user.role !== 'student') throw new HttpError(403, 'Only a student group leader can do that')
  if (group.creator_id !== user.id) throw new HttpError(403, 'Only the group leader can do that')
}
