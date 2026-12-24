import { query } from '../db.js'
import {
  loadProfessorAssignments,
  loadStudentAssignments,
  percent,
  summarizeProgress,
} from './assignments.js'

// Courses a student is enrolled in, with their personal completion on each one.
export async function studentCourses(studentId) {
  const [assignments, courses] = await Promise.all([
    loadStudentAssignments(studentId),
    query(
      `SELECT c.id, c.code, c.title, c.description, c.term, c.professor_id, c.created_at,
              p.name AS professor_name, p.email AS professor_email,
              (SELECT count(*)::int FROM course_enrollments ce2 WHERE ce2.course_id = c.id) AS student_count,
              (SELECT count(*)::int FROM groups g2 WHERE g2.course_id = c.id) AS group_count,
              g.id AS group_id, g.name AS group_name, g.creator_id AS group_leader_id,
              leader.name AS group_leader_name,
              (SELECT count(*)::int FROM group_members gm2 WHERE gm2.group_id = g.id) AS group_member_count
       FROM courses c
       JOIN course_enrollments ce ON ce.course_id = c.id AND ce.student_id = $1
       JOIN users p ON p.id = c.professor_id
       LEFT JOIN LATERAL (
         SELECT gr.id, gr.name, gr.creator_id
         FROM groups gr
         JOIN group_members gm ON gm.group_id = gr.id
         WHERE gm.user_id = $1 AND gr.course_id = c.id
         ORDER BY gm.joined_at
         LIMIT 1
       ) g ON true
       LEFT JOIN users leader ON leader.id = g.creator_id
       ORDER BY c.code`,
      [studentId]
    ),
  ])

  const byCourse = new Map()
  for (const assignment of assignments) {
    if (!byCourse.has(assignment.courseId)) byCourse.set(assignment.courseId, [])
    byCourse.get(assignment.courseId).push(assignment)
  }

  return courses.rows.map((row) => {
    const mine = byCourse.get(row.id) || []
    const submitted = mine.filter((item) => item.submitted).length
    const outstanding = mine
      .filter((item) => !item.submitted)
      .sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt))

    return {
      id: row.id,
      code: row.code,
      title: row.title,
      description: row.description,
      term: row.term,
      professorName: row.professor_name,
      professorEmail: row.professor_email,
      studentCount: row.student_count,
      groupCount: row.group_count,
      assignmentCount: mine.length,
      group: row.group_id
        ? {
            id: row.group_id,
            name: row.group_name,
            leaderId: row.group_leader_id,
            leaderName: row.group_leader_name,
            memberCount: row.group_member_count,
            isLeader: row.group_leader_id === studentId,
          }
        : null,
      progress: { submitted, total: mine.length, percent: percent(submitted, mine.length) },
      nextDueAt: outstanding[0]?.dueAt || null,
      allSubmitted: mine.length > 0 && submitted === mine.length,
    }
  })
}

// Courses a professor teaches, with class-wide completion across their assignments.
export async function professorCourses(professorId) {
  const [assignments, courses] = await Promise.all([
    loadProfessorAssignments(professorId),
    query(
      `SELECT c.id, c.code, c.title, c.description, c.term, c.professor_id, c.created_at, c.updated_at,
              (SELECT count(*)::int FROM course_enrollments ce WHERE ce.course_id = c.id) AS student_count,
              (SELECT count(*)::int FROM groups g WHERE g.course_id = c.id) AS group_count
       FROM courses c
       WHERE c.professor_id = $1
       ORDER BY c.code`,
      [professorId]
    ),
  ])

  const byCourse = new Map()
  for (const assignment of assignments) {
    if (!byCourse.has(assignment.courseId)) byCourse.set(assignment.courseId, [])
    byCourse.get(assignment.courseId).push(assignment)
  }

  return courses.rows.map((row) => {
    const items = byCourse.get(row.id) || []
    return {
      id: row.id,
      code: row.code,
      title: row.title,
      description: row.description,
      term: row.term,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      studentCount: row.student_count,
      groupCount: row.group_count,
      assignmentCount: items.length,
      progress: summarizeProgress(items),
      needsAttention: items.filter((item) => item.progress.overdue > 0).length,
    }
  })
}
