import { Router } from 'express'
import { z } from 'zod'
import { query, withTransaction } from '../db.js'
import { assertUuid, asyncHandler, HttpError, parse } from '../lib/http.js'
import {
  assertEnrolled,
  assertProfessorOwns,
  groupForStudent,
  loadCourse,
  loadCourseForViewer,
} from '../lib/access.js'
import {
  loadAssignmentGroupIds,
  loadGroupMembers,
  loadGroupTargets,
  loadIndividualTargets,
  loadProfessorAssignments,
  loadStudentAssignments,
  percent,
} from '../lib/assignments.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

const assignmentFields = {
  title: z
    .string({ required_error: 'Enter a title' })
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(140, 'Title is too long'),
  description: z.string().trim().max(5000, 'Description is too long').optional().default(''),
  dueAt: z
    .string({ required_error: 'Choose a due date' })
    .datetime({ offset: true, message: 'Enter a valid due date and time' }),
  oneDriveUrl: z
    .string({ required_error: 'Paste the OneDrive link' })
    .trim()
    .url('Enter a valid link')
    .refine((value) => value.startsWith('https://'), 'The submission link must start with https://'),
  submissionType: z.enum(['individual', 'group'], {
    errorMap: () => ({ message: 'Choose Individual or Group' }),
  }),
  groupTargeting: z
    .enum(['all', 'selected'], { errorMap: () => ({ message: 'Choose who should complete this assignment' }) })
    .optional(),
  groupIds: z.array(z.string().uuid('Choose groups from this course')).max(200, 'Too many groups selected').optional(),
}

const createSchema = z.object({
  courseId: z.string({ required_error: 'Choose a course' }).uuid('Choose a course'),
  ...assignmentFields,
})
const updateSchema = z.object({ ...assignmentFields })
const acknowledgeSchema = z.object({
  acknowledged: z.literal(true, {
    errorMap: () => ({ message: 'Confirm that you have uploaded your work first' }),
  }),
})
const statusSchema = z.enum(['submitted', 'pending', 'overdue'])

async function loadAssignment(id) {
  const assignmentId = assertUuid(id, 'Assignment not found')
  const { rows } = await query(
    `SELECT a.id, a.course_id, a.title, a.description, a.due_at, a.onedrive_url, a.submission_type,
            a.group_targeting, a.created_by, a.created_at, a.updated_at,
            c.code AS course_code, c.title AS course_title, c.professor_id
     FROM assignments a
     JOIN courses c ON c.id = a.course_id
     WHERE a.id = $1`,
    [assignmentId]
  )
  if (!rows[0]) throw new HttpError(404, 'Assignment not found')
  return rows[0]
}

function assertOwnsAssignment(assignment, user, status = 404) {
  if (user.role !== 'admin' || assignment.professor_id !== user.id) {
    throw new HttpError(status, status === 404 ? 'Assignment not found' : 'You can only manage courses you teach')
  }
}

// Works out which groups a group assignment is for. Individual assignments ignore
// targeting entirely. For "selected", every chosen group must belong to the course.
async function resolveGroupTargeting(courseId, submissionType, input) {
  if (submissionType !== 'group') return { targeting: 'all', groupIds: [] }
  if (input.groupTargeting !== 'selected') return { targeting: 'all', groupIds: [] }

  const groupIds = [...new Set(input.groupIds || [])]
  if (groupIds.length === 0) {
    throw new HttpError(400, 'Choose at least one group for this assignment')
  }

  const { rows } = await query(
    `SELECT id FROM groups WHERE course_id = $1 AND id = ANY($2::uuid[])`,
    [courseId, groupIds]
  )
  if (rows.length !== groupIds.length) {
    throw new HttpError(400, 'Some of the chosen groups are no longer in this course')
  }
  return { targeting: 'selected', groupIds }
}

function sameGroupSet(currentIds, nextIds) {
  if (currentIds.length !== nextIds.length) return false
  const next = new Set(nextIds)
  return currentIds.every((id) => next.has(id))
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    if (req.user.role === 'admin') {
      let courseId = null
      if (req.query.courseId !== undefined) {
        const course = await loadCourse(req.query.courseId)
        assertProfessorOwns(course, req.user)
        courseId = course.id
      }
      res.json({ assignments: await loadProfessorAssignments(req.user.id, courseId) })
      return
    }

    let courseId = null
    if (req.query.courseId !== undefined) {
      const { course } = await loadCourseForViewer(req.query.courseId, req.user)
      courseId = course.id
    }
    let assignments = await loadStudentAssignments(req.user.id, courseId)
    if (req.query.status !== undefined) {
      const status = parse(statusSchema, req.query.status)
      assignments = assignments.filter((item) => item.status === status)
    }
    res.json({ assignments })
  })
)

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const assignment = await loadAssignment(req.params.id)

    if (req.user.role === 'admin') {
      assertOwnsAssignment(assignment, req.user)

      const targets =
        assignment.submission_type === 'individual'
          ? await loadIndividualTargets(assignment)
          : await loadGroupTargets(assignment)

      const submitted = targets.filter((item) => item.status === 'submitted').length
      const overdue = targets.filter((item) => item.status === 'overdue').length
      const pending = targets.length - submitted - overdue
      const progress = {
        submitted,
        total: targets.length,
        remaining: targets.length - submitted,
        percent: percent(submitted, targets.length),
        overdue,
      }

      let visibleTargets = targets
      if (req.query.status !== undefined && req.query.status !== 'all') {
        const status = parse(statusSchema, req.query.status)
        visibleTargets = targets.filter((item) => item.status === status)
      }

      res.json({
        assignment: {
          id: assignment.id,
          courseId: assignment.course_id,
          courseCode: assignment.course_code,
          courseTitle: assignment.course_title,
          title: assignment.title,
          description: assignment.description,
          dueAt: assignment.due_at,
          oneDriveUrl: assignment.onedrive_url,
          submissionType: assignment.submission_type,
          groupTargeting: assignment.group_targeting,
          groupIds:
            assignment.submission_type === 'group' && assignment.group_targeting === 'selected'
              ? await loadAssignmentGroupIds(assignment.id)
              : [],
          createdAt: assignment.created_at,
          updatedAt: assignment.updated_at,
          progress,
          counts: { submitted, pending, overdue, total: targets.length },
          targets: visibleTargets,
          hasSubmissions: submitted > 0,
          isPastDue: new Date(assignment.due_at).getTime() < Date.now(),
        },
      })
      return
    }

    const visible = await loadStudentAssignments(req.user.id, assignment.course_id)
    const mine = visible.find((item) => item.id === assignment.id)
    if (!mine) throw new HttpError(404, 'Assignment not found')

    let group = mine.group
    if (group && mine.submissionType === 'group') {
      const members = await loadGroupMembers(group.id)
      group = {
        ...group,
        members: members.map((member) => ({ ...member, acknowledged: mine.submitted })),
      }
    }

    res.json({ assignment: { ...mine, group } })
  })
)

router.post(
  '/',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const input = parse(createSchema, req.body)
    const course = await loadCourse(input.courseId)
    assertProfessorOwns(course, req.user)

    const targeting = await resolveGroupTargeting(course.id, input.submissionType, input)

    const id = await withTransaction(async (run) => {
      const { rows } = await run(
        `INSERT INTO assignments
           (title, description, due_at, oneDrive_url, submission_type, group_targeting, course_id, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          input.title,
          input.description,
          input.dueAt,
          input.oneDriveUrl,
          input.submissionType,
          targeting.targeting,
          course.id,
          req.user.id,
        ]
      )
      if (targeting.groupIds.length > 0) {
        await run(
          `INSERT INTO assignment_groups (assignment_id, group_id)
           SELECT $1, unnest($2::uuid[])`,
          [rows[0].id, targeting.groupIds]
        )
      }
      return rows[0].id
    })
    res.status(201).json({ id })
  })
)

router.patch(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const assignment = await loadAssignment(req.params.id)
    assertOwnsAssignment(assignment, req.user, 403)
    const input = parse(updateSchema, req.body)

    const { rows } = await query(
      `SELECT count(*)::int AS count FROM submissions WHERE assignment_id = $1`,
      [assignment.id]
    )
    const hasSubmissions = rows[0].count > 0

    if (input.submissionType !== assignment.submission_type && hasSubmissions) {
      throw new HttpError(409, 'The submission type cannot change after a submission is acknowledged')
    }

    const targeting = await resolveGroupTargeting(assignment.course_id, input.submissionType, input)

    if (hasSubmissions && assignment.submission_type === 'group') {
      const currentIds =
        assignment.group_targeting === 'selected' ? await loadAssignmentGroupIds(assignment.id) : []
      if (targeting.targeting !== assignment.group_targeting || !sameGroupSet(currentIds, targeting.groupIds)) {
        throw new HttpError(409, 'The groups for this assignment cannot change after a submission is acknowledged')
      }
    }

    await withTransaction(async (run) => {
      await run(
        `UPDATE assignments
         SET title = $1, description = $2, due_at = $3, onedrive_url = $4,
             submission_type = $5, group_targeting = $6, updated_at = now()
         WHERE id = $7`,
        [
          input.title,
          input.description,
          input.dueAt,
          input.oneDriveUrl,
          input.submissionType,
          targeting.targeting,
          assignment.id,
        ]
      )
      await run(`DELETE FROM assignment_groups WHERE assignment_id = $1`, [assignment.id])
      if (targeting.groupIds.length > 0) {
        await run(
          `INSERT INTO assignment_groups (assignment_id, group_id)
           SELECT $1, unnest($2::uuid[])`,
          [assignment.id, targeting.groupIds]
        )
      }
    })
    res.json({ ok: true })
  })
)

router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const assignment = await loadAssignment(req.params.id)
    assertOwnsAssignment(assignment, req.user, 403)
    await query(`DELETE FROM assignments WHERE id = $1`, [assignment.id])
    res.json({ ok: true })
  })
)

router.post(
  '/:id/acknowledge',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const assignment = await loadAssignment(req.params.id)
    await assertEnrolled(assignment.course_id, req.user.id)
    parse(acknowledgeSchema, req.body)

    if (assignment.submission_type === 'individual') {
      try {
        const { rows } = await query(
          `INSERT INTO submissions (assignment_id, user_id, confirmed_by)
           VALUES ($1, $2, $2)
           RETURNING confirmed_at`,
          [assignment.id, req.user.id]
        )
        res.status(201).json({
          acknowledged: true,
          scope: 'individual',
          submittedAt: rows[0].confirmed_at,
          submittedByName: req.user.name,
        })
      } catch (error) {
        if (error.code === '23505') throw new HttpError(409, 'You have already acknowledged this assignment')
        throw error
      }
      return
    }

    const group = await groupForStudent(assignment.course_id, req.user.id)
    if (!group) {
      throw new HttpError(409, 'Create or join a group for this course before acknowledging a group assignment')
    }

    if (assignment.group_targeting === 'selected') {
      const { rows } = await query(
        `SELECT 1 FROM assignment_groups WHERE assignment_id = $1 AND group_id = $2`,
        [assignment.id, group.id]
      )
      if (!rows[0]) {
        throw new HttpError(403, 'This assignment was not given to your group')
      }
    }

    if (group.creator_id !== req.user.id) {
      throw new HttpError(403, 'Only the group leader can acknowledge a group submission')
    }

    try {
      const { rows } = await query(
        `INSERT INTO submissions (assignment_id, group_id, confirmed_by)
         VALUES ($1, $2, $3)
         RETURNING confirmed_at`,
        [assignment.id, group.id, req.user.id]
      )
      res.status(201).json({
        acknowledged: true,
        scope: 'group',
        submittedAt: rows[0].confirmed_at,
        submittedByName: req.user.name,
        group: { id: group.id, name: group.name },
      })
    } catch (error) {
      if (error.code === '23505') {
        throw new HttpError(409, 'This group submission has already been acknowledged')
      }
      throw error
    }
  })
)

export default router
