import bcrypt from 'bcryptjs'
import { pool } from './db.js'
import { runMigrations } from './migrate.js'
import { resolveProfessor } from './seed-professor.js'

const hoursFromNow = (hours) => new Date(Date.now() + hours * 60 * 60 * 1000)

const students = [
  { key: 'asha', name: 'Asha Menon', email: 'asha@joineazy.dev', studentId: 'S1001' },
  { key: 'rohan', name: 'Rohan Iyer', email: 'rohan@joineazy.dev', studentId: 'S1002' },
  { key: 'meera', name: 'Meera Kapoor', email: 'meera@joineazy.dev', studentId: 'S1003' },
  { key: 'dev', name: 'Dev Patel', email: 'dev@joineazy.dev', studentId: 'S1004' },
  { key: 'kabir', name: 'Kabir Nair', email: 'kabir@joineazy.dev', studentId: 'S1005' },
  { key: 'sara', name: 'Sara Fernandes', email: 'sara@joineazy.dev', studentId: 'S1006' },
  { key: 'nikhil', name: 'Nikhil Verma', email: 'nikhil@joineazy.dev', studentId: 'S1007' },
  { key: 'ishita', name: 'Ishita Rao', email: 'ishita@joineazy.dev', studentId: 'S1008' },
]

const courses = [
  {
    key: 'dsa',
    code: 'CS201',
    title: 'Data Structures & Algorithms',
    term: 'Semester 3 · 2026',
    description:
      'Lists, stacks, queues, trees and graphs, practised through weekly labs and problem sets.',
    students: ['asha', 'rohan', 'meera', 'dev', 'kabir', 'sara'],
  },
  {
    key: 'db',
    code: 'CS305',
    title: 'Database Systems',
    term: 'Semester 3 · 2026',
    description:
      'Relational modelling, SQL, normalisation and transactions, practised on a real Postgres project.',
    students: ['asha', 'meera', 'dev', 'sara'],
  },
  {
    key: 'web',
    code: 'CS310',
    title: 'Web Engineering',
    term: 'Semester 4 · 2026',
    description:
      'Modern full-stack web applications: APIs, auth, component design and shipping to production.',
    students: ['asha', 'rohan', 'nikhil', 'ishita'],
  },
]

const groups = [
  { key: 'alpha', course: 'dsa', name: 'Alpha', leader: 'asha', members: ['asha', 'rohan', 'meera'] },
  { key: 'beta', course: 'dsa', name: 'Beta', leader: 'dev', members: ['dev', 'kabir', 'sara'] },
  {
    key: 'nullpointers',
    course: 'db',
    name: 'Null Pointers',
    leader: 'meera',
    members: ['meera', 'asha', 'dev'],
  },
  { key: 'viewsource', course: 'web', name: 'View Source', leader: 'rohan', members: ['rohan', 'nikhil'] },
  { key: 'byteclub', course: 'web', name: 'Byte Club', leader: 'ishita', members: ['ishita'] },
]

const invites = [
  { group: 'byteclub', inviter: 'ishita', invitee: 'asha', status: 'pending' },
  {
    group: 'viewsource',
    inviter: 'rohan',
    invitee: 'nikhil',
    status: 'accepted',
    respondedHoursAgo: 120,
  },
]

const assignments = [
  {
    key: 'ps1',
    course: 'dsa',
    title: 'Problem set 1 — Asymptotic analysis',
    type: 'individual',
    dueInHours: 120,
    description:
      'Answer questions 1–6 from the problem sheet. Show your working for every bound you claim, and state whether each bound is tight.',
    oneDriveUrl: 'https://onedrive.live.com/edit.aspx?id=cs201-ps1',
  },
  {
    key: 'lab1',
    course: 'dsa',
    title: 'Lab report 1 — Linked lists',
    type: 'group',
    dueInHours: 48,
    description:
      'Implement a singly linked list with insert, delete and reverse. Upload the report and code to the shared OneDrive folder; the group leader acknowledges once for the whole group.',
    oneDriveUrl: 'https://onedrive.live.com/edit.aspx?id=cs201-lab1',
  },
  {
    key: 'quiz',
    course: 'dsa',
    title: 'Quiz reflection',
    type: 'individual',
    dueInHours: -48,
    description:
      'Write a short reflection on the week 4 quiz: one concept that clicked and one you want to revisit.',
    oneDriveUrl: 'https://onedrive.live.com/edit.aspx?id=cs201-quiz',
  },
  {
    key: 'lab2',
    course: 'dsa',
    title: 'Lab report 2 — Stacks & queues',
    type: 'group',
    dueInHours: 216,
    description:
      'Build a browser undo stack and a printer queue simulation, then document the trade-offs of each implementation.',
    oneDriveUrl: 'https://onedrive.live.com/edit.aspx?id=cs201-lab2',
  },
  {
    key: 'er',
    course: 'db',
    title: 'ER modelling assignment',
    type: 'group',
    dueInHours: 72,
    description:
      'Model a library lending system as an ER diagram, define keys and cardinalities, and map it to relational tables.',
    oneDriveUrl: 'https://onedrive.live.com/edit.aspx?id=cs305-er',
  },
  {
    key: 'sql',
    course: 'db',
    title: 'SQL joins worksheet',
    type: 'individual',
    dueInHours: 144,
    description:
      'Write joins for the ten queries in the worksheet. Include the output for queries 1, 4 and 7.',
    oneDriveUrl: 'https://onedrive.live.com/edit.aspx?id=cs305-sql',
  },
  {
    key: 'portfolio',
    course: 'web',
    title: 'Portfolio critique',
    type: 'individual',
    dueInHours: 96,
    description:
      'Review the portfolio you built in week 3. List three usability problems and the fixes you shipped for them.',
    oneDriveUrl: 'https://onedrive.live.com/edit.aspx?id=cs310-portfolio',
  },
  {
    key: 'sprint',
    course: 'web',
    title: 'Landing page sprint',
    type: 'group',
    dueInHours: 192,
    description:
      'Plan, build and deploy a responsive landing page for a student club. Share the repo link in the OneDrive note.',
    oneDriveUrl: 'https://onedrive.live.com/edit.aspx?id=cs310-sprint',
  },
]

const submissions = [
  { assignment: 'ps1', student: 'rohan', hoursAgo: 26 },
  { assignment: 'ps1', student: 'meera', hoursAgo: 12 },
  { assignment: 'lab1', group: 'alpha', confirmedBy: 'asha', hoursAgo: 8 },
  { assignment: 'quiz', student: 'rohan', hoursAgo: 70 },
  { assignment: 'quiz', student: 'meera', hoursAgo: 65 },
  { assignment: 'quiz', student: 'kabir', hoursAgo: 52 },
  { assignment: 'er', group: 'nullpointers', confirmedBy: 'meera', hoursAgo: 18 },
  { assignment: 'sql', student: 'asha', hoursAgo: 30 },
  { assignment: 'sql', student: 'meera', hoursAgo: 22 },
  { assignment: 'portfolio', student: 'rohan', hoursAgo: 40 },
  { assignment: 'portfolio', student: 'nikhil', hoursAgo: 6 },
]

async function main() {
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;')
  await runMigrations()

  const professor = resolveProfessor()
  const studentHash = await bcrypt.hash('student123', 10)
  const teacherHash = await bcrypt.hash(professor.password, 10)
  const userIds = {}

  const { rows: teacherRows } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'admin')
     RETURNING id`,
    [professor.name, professor.email, teacherHash]
  )
  userIds.priya = teacherRows[0].id

  for (const person of students) {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, student_id)
       VALUES ($1, $2, $3, 'student', $4)
       RETURNING id`,
      [person.name, person.email, studentHash, person.studentId]
    )
    userIds[person.key] = rows[0].id
  }

  const courseIds = {}
  for (const course of courses) {
    const { rows } = await pool.query(
      `INSERT INTO courses (code, title, description, term, professor_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [course.code, course.title, course.description, course.term, userIds.priya]
    )
    courseIds[course.key] = rows[0].id

    for (const student of course.students) {
      await pool.query(
        `INSERT INTO course_enrollments (course_id, student_id) VALUES ($1, $2)`,
        [rows[0].id, userIds[student]]
      )
    }
  }

  const groupIds = {}
  for (const group of groups) {
    const { rows } = await pool.query(
      `INSERT INTO groups (name, course_id, creator_id) VALUES ($1, $2, $3) RETURNING id`,
      [group.name, courseIds[group.course], userIds[group.leader]]
    )
    groupIds[group.key] = rows[0].id

    for (const member of group.members) {
      await pool.query(`INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)`, [
        rows[0].id,
        userIds[member],
      ])
    }
  }

  for (const invite of invites) {
    const respondedAt = invite.status === 'pending' ? null : hoursFromNow(-(invite.respondedHoursAgo || 1))
    await pool.query(
      `INSERT INTO group_invites (group_id, inviter_id, invitee_id, status, responded_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        groupIds[invite.group],
        userIds[invite.inviter],
        userIds[invite.invitee],
        invite.status,
        respondedAt,
      ]
    )
  }

  const assignmentIds = {}
  for (const assignment of assignments) {
    const { rows } = await pool.query(
      `INSERT INTO assignments (title, description, due_at, onedrive_url, submission_type, course_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [
        assignment.title,
        assignment.description,
        hoursFromNow(assignment.dueInHours),
        assignment.oneDriveUrl,
        assignment.type,
        courseIds[assignment.course],
        userIds.priya,
      ]
    )
    assignmentIds[assignment.key] = rows[0].id
  }

  for (const submission of submissions) {
    const confirmedAt = hoursFromNow(-submission.hoursAgo)
    if (submission.group) {
      await pool.query(
        `INSERT INTO submissions (assignment_id, group_id, confirmed_by, confirmed_at)
         VALUES ($1, $2, $3, $4)`,
        [
          assignmentIds[submission.assignment],
          groupIds[submission.group],
          userIds[submission.confirmedBy],
          confirmedAt,
        ]
      )
    } else {
      await pool.query(
        `INSERT INTO submissions (assignment_id, user_id, confirmed_by, confirmed_at)
         VALUES ($1, $2, $2, $3)`,
        [assignmentIds[submission.assignment], userIds[submission.student], confirmedAt]
      )
    }
  }

  console.log('Database reset, migrated and seeded.')
  console.log(
    professor.fromEnv
      ? `Professor  ${professor.email} / the ADMIN_PASSWORD from backend/.env`
      : 'Professor  teacher@joineazy.dev / teacher123'
  )
  console.log('Student    asha@joineazy.dev    / student123 (also rohan, meera, dev, kabir, sara, nikhil, ishita)')
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => pool.end())
