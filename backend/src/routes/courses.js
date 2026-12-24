import { Router } from 'express'
import { z } from 'zod'
import { query, withTransaction } from '../db.js'
import { assertUuid, asyncHandler, HttpError, parse, publicStudent } from '../lib/http.js'
import { assertProfessorOwns, groupForStudent, isEnrolled, loadCourse, loadCourseForViewer } from '../lib/access.js'
import {
  loadProfessorAssignments,
  loadStudentAssignments,
  percent,
  summarizeProgress,
} from '../lib/assignments.js'
import { professorCourses, studentCourses } from '../lib/courses.js'
import { findStudent } from '../lib/students.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

const courseSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Course code must be at least 2 characters')
    .max(12, 'Course code is too long')
    .regex(/^[A-Za-z0-9 -]+$/, 'Course code can use letters, numbers, spaces and hyphens'),
  title: z.string().trim().min(3, 'Course title must be at least 3 characters').max(120, 'Course title is too long'),
  description: z.string().trim().max(1000, 'Description is too long').optional().default(''),
  term: z.string().trim().max(60, 'Term is too long').optional().default(''),
})

const lookupSchema = z.object({
  email: z.string().trim().max(160).optional().or(z.literal('')),
  studentId: z.string().trim().max(20).optional().or(z.literal('')),
})

const statusFilter = z.enum(['submitted', 'pending', 'overdue'])

function normalizeCode(code) {
  return code.toUpperCase().replace(/\s+/g, ' ')
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const courses =
      req.user.role === 'admin' ? await professorCourses(req.user.id) : await studentCourses(req.user.id)
    res.json({ courses })
  })
)

router.post(
  '/',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const input = parse(courseSchema, req.body)
    const code = normalizeCode(input.code)
    try {
      const { rows } = await query(
        `INSERT INTO courses (code, title, description, term, professor_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [code, input.title, input.description, input.term, req.user.id]
      )
      res.status(201).json({ id: rows[0].id })
    } catch (error) {
      if (error.code === '23505') throw new HttpError(409, `A course with the code ${code} already exists`)
      throw error
    }
  })
)

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { course, isProfessor } = await loadCourseForViewer(req.params.id, req.user)

    let assignments
    let group = null
    if (isProfessor) {
      assignments = await loadProfessorAssignments(req.user.id, course.id)
    } else {
      assignments = await loadStudentAssignments(req.user.id, course.id)
      group = await groupForStudent(course.id, req.user.id)
    }

    const counts = await query(
      `SELECT (SELECT count(*)::int FROM course_enrollments ce WHERE ce.course_id = $1) AS student_count,
              (SELECT count(*)::int FROM groups g WHERE g.course_id = $1) AS group_count`,
      [course.id]
    )

    const progress = isProfessor
      ? summarizeProgress(assignments)
      : (() => {
          const submitted = assignments.filter((item) => item.submitted).length
          return { submitted, total: assignments.length, percent: percent(submitted, assignments.length) }
        })()

    res.json({
      course: {
        id: course.id,
        code: course.code,
        title: course.title,
        description: course.description,
        term: course.term,
        professorId: course.professor_id,
        professorName: course.professor_name,
        professorEmail: course.professor_email,
        studentCount: counts.rows[0].student_count,
        groupCount: counts.rows[0].group_count,
        assignmentCount: assignments.length,
        progress,
        isProfessor,
        group: group
          ? {
              id: group.id,
              name: group.name,
              leaderId: group.creator_id,
              leaderName: group.leader_name,
              isLeader: group.creator_id === req.user.id,
            }
          : null,
      },
    })
  })
)

router.patch(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const course = await loadCourse(req.params.id)
    assertProfessorOwns(course, req.user)
    const input = parse(courseSchema, req.body)
    const code = normalizeCode(input.code)

    try {
      await query(
        `UPDATE courses
         SET code = $1, title = $2, description = $3, term = $4, updated_at = now()
         WHERE id = $5`,
        [code, input.title, input.description, input.term, course.id]
      )
    } catch (error) {
      if (error.code === '23505') throw new HttpError(409, `A course with the code ${code} already exists`)
      throw error
    }
    res.json({ ok: true })
  })
)

router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const course = await loadCourse(req.params.id)
    assertProfessorOwns(course, req.user)
    await query(`DELETE FROM courses WHERE id = $1`, [course.id])
    res.json({ ok: true })
  })
)

router.get(
  '/:id/assignments',
  asyncHandler(async (req, res) => {
    const { course, isProfessor } = await loadCourseForViewer(req.params.id, req.user)

    if (isProfessor) {
      const assignments = await loadProfessorAssignments(req.user.id, course.id)
      res.json({ assignments })
      return
    }

    let assignments = await loadStudentAssignments(req.user.id, course.id)
    if (req.query.status !== undefined) {
      const status = parse(statusFilter, req.query.status)
      assignments = assignments.filter((item) => item.status === status)
    }
    res.json({ assignments })
  })
)

router.get(
  '/:id/roster',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const course = await loadCourse(req.params.id)
    assertProfessorOwns(course, req.user)

    const { rows } = await query(
      `SELECT u.id, u.name, u.email, u.student_id, ce.enrolled_at,
              g.id AS group_id, g.name AS group_name, g.creator_id AS group_leader_id,
              (SELECT count(*)::int FROM group_members gm2 WHERE gm2.group_id = g.id) AS group_member_count,
              (SELECT count(*)::int FROM assignments a
                WHERE a.course_id = $1 AND a.submission_type = 'individual') AS individual_total,
              (SELECT count(*)::int FROM submissions s
                 JOIN assignments a ON a.id = s.assignment_id
                WHERE a.course_id = $1 AND a.submission_type = 'individual' AND s.user_id = u.id) AS individual_submitted
       FROM course_enrollments ce
       JOIN users u ON u.id = ce.student_id
       LEFT JOIN LATERAL (
         SELECT gr.id, gr.name, gr.creator_id
         FROM groups gr
         JOIN group_members gm ON gm.group_id = gr.id
         WHERE gm.user_id = u.id AND gr.course_id = $1
         ORDER BY gm.joined_at
         LIMIT 1
       ) g ON true
       WHERE ce.course_id = $1
       ORDER BY u.name`,
      [course.id]
    )

    res.json({
      roster: rows.map((row) => ({
        id: row.id,
        name: row.name,
        email: row.email,
        studentId: row.student_id,
        enrolledAt: row.enrolled_at,
        group: row.group_id
          ? {
              id: row.group_id,
              name: row.group_name,
              isLeader: row.group_leader_id === row.id,
              memberCount: row.group_member_count,
            }
          : null,
        individual: {
          submitted: row.individual_submitted,
          total: row.individual_total,
          percent: percent(row.individual_submitted, row.individual_total),
        },
      })),
    })
  })
)

router.post(
  '/:id/students',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const course = await loadCourse(req.params.id)
    assertProfessorOwns(course, req.user)
    const input = parse(lookupSchema, req.body)
    const student = await findStudent(input, query)

    if (await isEnrolled(course.id, student.id)) {
      throw new HttpError(409, 'That student is already enrolled in this course')
    }
    await query(
      `INSERT INTO course_enrollments (course_id, student_id) VALUES ($1, $2)`,
      [course.id, student.id]
    )
    res.status(201).json({ student: publicStudent(student) })
  })
)

router.delete(
  '/:id/students/:studentId',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const course = await loadCourse(req.params.id)
    assertProfessorOwns(course, req.user)
    const studentId = assertUuid(req.params.studentId, 'Student not found')

    await withTransaction(async (run) => {
      const enrollment = await run(
        `SELECT 1 FROM course_enrollments WHERE course_id = $1 AND student_id = $2`,
        [course.id, studentId]
      )
      if (!enrollment.rows[0]) throw new HttpError(404, 'That student is not enrolled in this course')

      const groupResult = await run(
        `SELECT g.id, g.creator_id
         FROM groups g
         JOIN group_members gm ON gm.group_id = g.id
         WHERE g.course_id = $1 AND gm.user_id = $2
         ORDER BY gm.joined_at
         LIMIT 1`,
        [course.id, studentId]
      )
      const group = groupResult.rows[0]

      if (group) {
        await run(`DELETE FROM group_members WHERE group_id = $1 AND user_id = $2`, [group.id, studentId])

        if (group.creator_id === studentId) {
          const nextLeader = await run(
            `SELECT user_id FROM group_members WHERE group_id = $1 ORDER BY joined_at LIMIT 1`,
            [group.id]
          )
          if (nextLeader.rows[0]) {
            await run(`UPDATE groups SET creator_id = $1, updated_at = now() WHERE id = $2`, [
              nextLeader.rows[0].user_id,
              group.id,
            ])
          } else {
            await run(`DELETE FROM groups WHERE id = $1`, [group.id])
          }
        }
      }

      await run(
        `DELETE FROM group_invites
         WHERE invitee_id = $2 AND status = 'pending'
           AND group_id IN (SELECT id FROM groups WHERE course_id = $1)`,
        [course.id, studentId]
      )
      await run(`DELETE FROM course_enrollments WHERE course_id = $1 AND student_id = $2`, [
        course.id,
        studentId,
      ])
    })

    res.json({ ok: true })
  })
)

export default router
