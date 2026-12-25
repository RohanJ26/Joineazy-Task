import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { pool, query } from '../src/db.js'
import { resolveProfessor } from '../src/seed-professor.js'

// These tests exercise the real Express app against the PostgreSQL database in
// DATABASE_URL. They expect the seeded demo data (`npm run db:reset` first) and
// acknowledge a few seeded assignments, so run `npm run db:reset` again after.

let server
let base

before(async () => {
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  base = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve) => server.close(resolve))
  await pool.end()
})

async function call(path, { token, method = 'GET', body } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const data = await response.json().catch(() => null)
  return { status: response.status, body: data }
}

async function login(email, password) {
  const result = await call('/api/auth/login', { method: 'POST', body: { email, password } })
  assert.equal(result.status, 200, `login failed for ${email}: ${JSON.stringify(result.body)}`)
  return result.body
}

const suffix = Date.now().toString().slice(-5)
const professor = resolveProfessor()
let shared = null

async function tokens() {
  if (shared) return shared
  const [teacher, asha, meera, rohan, sara, kabir] = await Promise.all([
    login(professor.email, professor.password),
    login('asha@joineazy.dev', 'student123'),
    login('meera@joineazy.dev', 'student123'),
    login('rohan@joineazy.dev', 'student123'),
    login('sara@joineazy.dev', 'student123'),
    login('kabir@joineazy.dev', 'student123'),
  ])
  shared = { teacher, asha, meera, rohan, sara, kabir }
  return shared
}

test('health endpoint responds', async () => {
  const result = await call('/api/health')
  assert.equal(result.status, 200)
  assert.deepEqual(result.body, { ok: true })
})

test('login validates input and returns role-based redirects', async () => {
  const bad = await call('/api/auth/login', { method: 'POST', body: { email: professor.email, password: 'wrong' } })
  assert.equal(bad.status, 401)

  const invalid = await call('/api/auth/login', { method: 'POST', body: { email: 'not-an-email', password: '' } })
  assert.equal(invalid.status, 400)

  const teacher = await login(professor.email, professor.password)
  assert.equal(teacher.user.role, 'admin')
  assert.equal(teacher.redirectTo, '/admin')
  assert.ok(teacher.token)

  const asha = await login('asha@joineazy.dev', 'student123')
  assert.equal(asha.user.role, 'student')
  assert.equal(asha.redirectTo, '/')
})

test('protected routes reject missing tokens and wrong roles', async () => {
  const anonymous = await call('/api/dashboard/student')
  assert.equal(anonymous.status, 401)

  const { asha } = await tokens()
  const asProfessor = await call('/api/dashboard/professor', { token: asha.token })
  assert.equal(asProfessor.status, 403)

  const createCourse = await call('/api/courses', {
    token: asha.token,
    method: 'POST',
    body: { code: 'HACK1', title: 'Should not be allowed' },
  })
  assert.equal(createCourse.status, 403)

  const invalidToken = await call('/api/auth/me', { token: 'not.a.jwt' })
  assert.equal(invalidToken.status, 401)
})

test('unregistered visitors cannot read a course they are not enrolled in', async () => {
  const { teacher } = await tokens()
  const courses = await call('/api/courses', { token: teacher.token })
  const cs201 = courses.body.courses.find((course) => course.code === 'CS201')
  assert.ok(cs201, 'seeded CS201 course should exist')

  const registered = await call('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Test Visitor',
      email: `visitor.${suffix}@joineazy.dev`,
      password: 'visitorpass1',
      studentId: `T${suffix}`,
    },
  })
  assert.equal(registered.status, 201)
  assert.equal(registered.body.user.role, 'student')

  const course = await call(`/api/courses/${cs201.id}`, { token: registered.body.token })
  assert.equal(course.status, 404)

  const roster = await call(`/api/courses/${cs201.id}/roster`, { token: registered.body.token })
  assert.equal(roster.status, 403)

  const duplicateId = await call('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Duplicate ID',
      email: `dupe.${suffix}@joineazy.dev`,
      password: 'visitorpass1',
      studentId: `T${suffix}`,
    },
  })
  assert.equal(duplicateId.status, 409)

  await query('DELETE FROM users WHERE email = $1', [`visitor.${suffix}@joineazy.dev`])
})

test('group acknowledgment is leader-only and reflected for every member', async () => {
  const { asha, meera, rohan } = await tokens()

  const list = await call('/api/assignments', { token: asha.token })
  const lab2 = list.body.assignments.find((item) => item.title.startsWith('Lab report 2'))
  assert.ok(lab2, 'Lab report 2 should be visible to Asha')
  assert.equal(lab2.submissionType, 'group')

  const memberAttempt = await call(`/api/assignments/${lab2.id}/acknowledge`, {
    token: meera.token,
    method: 'POST',
    body: { acknowledged: true },
  })
  assert.equal(memberAttempt.status, 403)
  assert.match(memberAttempt.body.error, /leader/i)

  const missingConfirmation = await call(`/api/assignments/${lab2.id}/acknowledge`, {
    token: asha.token,
    method: 'POST',
    body: {},
  })
  assert.equal(missingConfirmation.status, 400)

  const leaderAttempt = await call(`/api/assignments/${lab2.id}/acknowledge`, {
    token: asha.token,
    method: 'POST',
    body: { acknowledged: true },
  })
  assert.equal(leaderAttempt.status, 201)
  assert.equal(leaderAttempt.body.scope, 'group')

  const again = await call(`/api/assignments/${lab2.id}/acknowledge`, {
    token: asha.token,
    method: 'POST',
    body: { acknowledged: true },
  })
  assert.equal(again.status, 409)

  const teammateView = await call(`/api/assignments/${lab2.id}`, { token: rohan.token })
  assert.equal(teammateView.status, 200)
  assert.equal(teammateView.body.assignment.submitted, true)
  assert.equal(teammateView.body.assignment.submittedByName, 'Asha Menon')
  assert.equal(teammateView.body.assignment.canAcknowledge, false)
  assert.equal(teammateView.body.assignment.group.members.every((member) => member.acknowledged), true)

  const { teacher } = await tokens()
  const professorView = await call(`/api/assignments/${lab2.id}`, { token: teacher.token })
  const alpha = professorView.body.assignment.targets.find((target) => target.name === 'Alpha')
  const beta = professorView.body.assignment.targets.find((target) => target.name === 'Beta')
  assert.equal(alpha.status, 'submitted')
  assert.equal(alpha.submittedByName, 'Asha Menon')
  assert.equal(beta.status, 'pending')
})

test('individual acknowledgment is final and cannot be repeated', async () => {
  const { asha } = await tokens()
  const list = await call('/api/assignments', { token: asha.token })
  const problemSet = list.body.assignments.find((item) => item.title.startsWith('Problem set 1'))
  assert.ok(problemSet)

  const detail = await call(`/api/assignments/${problemSet.id}`, { token: asha.token })
  assert.equal(detail.body.assignment.canAcknowledge, true)

  const acknowledged = await call(`/api/assignments/${problemSet.id}/acknowledge`, {
    token: asha.token,
    method: 'POST',
    body: { acknowledged: true },
  })
  assert.equal(acknowledged.status, 201)
  assert.equal(acknowledged.body.scope, 'individual')

  const duplicate = await call(`/api/assignments/${problemSet.id}/acknowledge`, {
    token: asha.token,
    method: 'POST',
    body: { acknowledged: true },
  })
  assert.equal(duplicate.status, 409)
})

test('professor manages courses, roster and assignments with ownership checks', async () => {
  const { teacher } = await tokens()
  const code = `T${suffix}`

  const created = await call('/api/courses', {
    token: teacher.token,
    method: 'POST',
    body: { code, title: 'Test Course', term: 'Test term', description: 'Created by the test suite' },
  })
  assert.equal(created.status, 201)
  const courseId = created.body.id

  const duplicateCode = await call('/api/courses', {
    token: teacher.token,
    method: 'POST',
    body: { code, title: 'Another course' },
  })
  assert.equal(duplicateCode.status, 409)

  const renamed = await call(`/api/courses/${courseId}`, {
    token: teacher.token,
    method: 'PATCH',
    body: { code, title: 'Test Course (renamed)', term: '', description: '' },
  })
  assert.equal(renamed.status, 200)

  const enroll = await call(`/api/courses/${courseId}/students`, {
    token: teacher.token,
    method: 'POST',
    body: { studentId: 'S1001' },
  })
  assert.equal(enroll.status, 201)
  assert.equal(enroll.body.student.name, 'Asha Menon')

  const enrollAgain = await call(`/api/courses/${courseId}/students`, {
    token: teacher.token,
    method: 'POST',
    body: { email: 'asha@joineazy.dev' },
  })
  assert.equal(enrollAgain.status, 409)

  const roster = await call(`/api/courses/${courseId}/roster`, { token: teacher.token })
  assert.equal(roster.body.roster.length, 1)
  assert.equal(roster.body.roster[0].name, 'Asha Menon')

  const posted = await call('/api/assignments', {
    token: teacher.token,
    method: 'POST',
    body: {
      courseId,
      title: 'Integration test assignment',
      description: 'Created by the test suite',
      dueAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
      oneDriveUrl: 'https://onedrive.live.com/edit.aspx?id=test',
      submissionType: 'individual',
    },
  })
  assert.equal(posted.status, 201)

  const courseAssignments = await call(`/api/assignments?courseId=${courseId}`, { token: teacher.token })
  assert.equal(courseAssignments.body.assignments.length, 1)
  assert.equal(courseAssignments.body.assignments[0].progress.total, 1)

  const removed = await call(`/api/courses/${courseId}/students/${roster.body.roster[0].id}`, {
    token: teacher.token,
    method: 'DELETE',
  })
  assert.equal(removed.status, 200)

  const rosterAfter = await call(`/api/courses/${courseId}/roster`, { token: teacher.token })
  assert.equal(rosterAfter.body.roster.length, 0)

  const deleteCourse = await call(`/api/courses/${courseId}`, { token: teacher.token, method: 'DELETE' })
  assert.equal(deleteCourse.status, 200)

  const missing = await call(`/api/courses/${courseId}`, { token: teacher.token })
  assert.equal(missing.status, 404)
})

test('submission type locks after the first acknowledgment', async () => {
  const { teacher, asha } = await tokens()
  const created = await call('/api/courses', {
    token: teacher.token,
    method: 'POST',
    body: { code: `L${suffix}`, title: 'Lock test course' },
  })
  assert.equal(created.status, 201)
  const courseId = created.body.id

  await call(`/api/courses/${courseId}/students`, { token: teacher.token, method: 'POST', body: { studentId: 'S1001' } })

  const posted = await call('/api/assignments', {
    token: teacher.token,
    method: 'POST',
    body: {
      courseId,
      title: 'Lock test assignment',
      dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      oneDriveUrl: 'https://onedrive.live.com/edit.aspx?id=lock',
      submissionType: 'individual',
    },
  })
  assert.equal(posted.status, 201)
  const assignmentId = posted.body.id

  const acknowledged = await call(`/api/assignments/${assignmentId}/acknowledge`, {
    token: asha.token,
    method: 'POST',
    body: { acknowledged: true },
  })
  assert.equal(acknowledged.status, 201)

  const switchType = await call(`/api/assignments/${assignmentId}`, {
    token: teacher.token,
    method: 'PATCH',
    body: {
      title: 'Lock test assignment',
      description: '',
      dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      oneDriveUrl: 'https://onedrive.live.com/edit.aspx?id=lock',
      submissionType: 'group',
    },
  })
  assert.equal(switchType.status, 409)

  const retitle = await call(`/api/assignments/${assignmentId}`, {
    token: teacher.token,
    method: 'PATCH',
    body: {
      title: 'Retitled after acknowledgment',
      description: '',
      dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      oneDriveUrl: 'https://onedrive.live.com/edit.aspx?id=lock',
      submissionType: 'individual',
    },
  })
  assert.equal(retitle.status, 200)

  const filtered = await call(`/api/assignments/${assignmentId}?status=submitted`, { token: teacher.token })
  assert.equal(filtered.body.assignment.targets.length, 1)
  assert.equal(filtered.body.assignment.targets[0].name, 'Asha Menon')

  await call(`/api/courses/${courseId}`, { token: teacher.token, method: 'DELETE' })
})

test('group invites enforce enrollment and one group per course', async () => {
  const { teacher, asha, sara } = await tokens()
  const created = await call('/api/courses', {
    token: teacher.token,
    method: 'POST',
    body: { code: `G${suffix}`, title: 'Group test course' },
  })
  assert.equal(created.status, 201)
  const courseId = created.body.id

  await call(`/api/courses/${courseId}/students`, { token: teacher.token, method: 'POST', body: { studentId: 'S1001' } })
  await call(`/api/courses/${courseId}/students`, { token: teacher.token, method: 'POST', body: { studentId: 'S1006' } })

  const group = await call(`/api/courses/${courseId}/groups`, {
    token: asha.token,
    method: 'POST',
    body: { name: 'Test crew' },
  })
  assert.equal(group.status, 201)

  const secondGroup = await call(`/api/courses/${courseId}/groups`, {
    token: asha.token,
    method: 'POST',
    body: { name: 'Second crew' },
  })
  assert.equal(secondGroup.status, 409)

  const inviteNonEnrolled = await call(`/api/groups/${group.body.group.id}/invites`, {
    token: asha.token,
    method: 'POST',
    body: { studentId: 'S1005' },
  })
  assert.equal(inviteNonEnrolled.status, 400)

  const invite = await call(`/api/groups/${group.body.group.id}/invites`, {
    token: asha.token,
    method: 'POST',
    body: { studentId: 'S1006' },
  })
  assert.equal(invite.status, 201)

  const inviteAgain = await call(`/api/groups/${group.body.group.id}/invites`, {
    token: asha.token,
    method: 'POST',
    body: { email: 'sara@joineazy.dev' },
  })
  assert.equal(inviteAgain.status, 409)

  const inbox = await call('/api/invites', { token: sara.token })
  const pending = inbox.body.invites.find((item) => item.id === invite.body.invite.id)
  assert.ok(pending, 'Sara should see the invite')

  const accepted = await call(`/api/invites/${pending.id}/accept`, { token: sara.token, method: 'POST' })
  assert.equal(accepted.status, 200)

  const saraGroupAttempt = await call(`/api/courses/${courseId}/groups`, {
    token: sara.token,
    method: 'POST',
    body: { name: 'Rival crew' },
  })
  assert.equal(saraGroupAttempt.status, 409)

  const memberCannotInvite = await call(`/api/groups/${group.body.group.id}/invites`, {
    token: sara.token,
    method: 'POST',
    body: { studentId: 'S1002' },
  })
  assert.equal(memberCannotInvite.status, 403)

  const detail = await call(`/api/groups/${group.body.group.id}`, { token: sara.token })
  assert.equal(detail.status, 200)
  assert.equal(detail.body.group.members.length, 2)
  assert.equal(detail.body.group.isLeader, false)

  await call(`/api/courses/${courseId}`, { token: teacher.token, method: 'DELETE' })
})
