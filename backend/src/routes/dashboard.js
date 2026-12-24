import { Router } from 'express'
import { query } from '../db.js'
import { asyncHandler } from '../lib/http.js'
import { loadProfessorAssignments, loadStudentAssignments, percent } from '../lib/assignments.js'
import { professorCourses, studentCourses } from '../lib/courses.js'
import { listPendingInvites } from '../lib/invites.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

router.get(
  '/student',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const [assignments, courses, invites] = await Promise.all([
      loadStudentAssignments(req.user.id),
      studentCourses(req.user.id),
      listPendingInvites(req.user.id),
    ])

    const now = Date.now()
    const weekAhead = now + 7 * 24 * 60 * 60 * 1000
    const submitted = assignments.filter((item) => item.submitted).length
    const overdue = assignments.filter((item) => item.status === 'overdue').length
    const dueSoon = assignments.filter(
      (item) => item.status === 'pending' && new Date(item.dueAt).getTime() <= weekAhead
    ).length

    res.json({
      greetingName: req.user.name.split(' ')[0],
      summary: {
        courses: courses.length,
        total: assignments.length,
        submitted,
        pending: assignments.length - submitted,
        overdue,
        dueSoon,
        percent: percent(submitted, assignments.length),
      },
      courses,
      upNext: assignments.filter((item) => !item.submitted).slice(0, 4),
      invites,
    })
  })
)

router.get(
  '/professor',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const [courses, assignments, studentCountResult, recentResult] = await Promise.all([
      professorCourses(req.user.id),
      loadProfessorAssignments(req.user.id),
      query(
        `SELECT count(DISTINCT ce.student_id)::int AS count
         FROM course_enrollments ce
         JOIN courses c ON c.id = ce.course_id
         WHERE c.professor_id = $1`,
        [req.user.id]
      ),
      query(
        `SELECT s.confirmed_at, cu.name AS confirmed_by_name,
                a.id AS assignment_id, a.title, a.submission_type,
                c.code AS course_code, su.name AS student_name, g.name AS group_name
         FROM submissions s
         JOIN assignments a ON a.id = s.assignment_id
         JOIN courses c ON c.id = a.course_id
         JOIN users cu ON cu.id = s.confirmed_by
         LEFT JOIN users su ON su.id = s.user_id
         LEFT JOIN groups g ON g.id = s.group_id
         WHERE c.professor_id = $1
         ORDER BY s.confirmed_at DESC
         LIMIT 6`,
        [req.user.id]
      ),
    ])

    let submitted = 0
    let total = 0
    let overdue = 0
    for (const assignment of assignments) {
      submitted += assignment.progress.submitted
      total += assignment.progress.total
      overdue += assignment.progress.overdue
    }

    const attention = assignments
      .filter((item) => item.progress.total > 0 && !item.isComplete)
      .sort((a, b) => {
        const aOverdue = a.progress.overdue > 0 ? 1 : 0
        const bOverdue = b.progress.overdue > 0 ? 1 : 0
        if (aOverdue !== bOverdue) return bOverdue - aOverdue
        if (a.progress.percent !== b.progress.percent) return a.progress.percent - b.progress.percent
        return new Date(a.dueAt) - new Date(b.dueAt)
      })
      .slice(0, 4)

    res.json({
      greetingName: req.user.name.split(' ')[0],
      summary: {
        courses: courses.length,
        students: studentCountResult.rows[0].count,
        groups: courses.reduce((sum, course) => sum + course.groupCount, 0),
        assignments: assignments.length,
        submitted,
        total,
        percent: percent(submitted, total),
        overdue,
      },
      courses,
      attention,
      recent: recentResult.rows.map((row) => ({
        id: row.assignment_id,
        at: row.confirmed_at,
        assignmentId: row.assignment_id,
        assignmentTitle: row.title,
        courseCode: row.course_code,
        submissionType: row.submission_type,
        who:
          row.submission_type === 'group'
            ? `${row.group_name} · acknowledged by ${row.confirmed_by_name}`
            : row.student_name,
      })),
    })
  })
)

export default router
