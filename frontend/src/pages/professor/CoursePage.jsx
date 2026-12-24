import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import useSWR from 'swr'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Crown,
  ListChecks,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  Users,
  UsersRound,
} from 'lucide-react'
import { api } from '../../api'
import { ProfessorAssignmentRow } from '../../components/AssignmentRow'
import {
  Alert,
  Avatar,
  AvatarStack,
  BackLink,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  ProgressBar,
  Skeleton,
  StatCard,
  cn,
  useToast,
} from '../../components/ui'

const TABS = [
  { key: 'assignments', label: 'Assignments' },
  { key: 'groups', label: 'Groups' },
  { key: 'roster', label: 'Roster' },
]

function CourseSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-56 w-full rounded-3xl" />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-80 w-full rounded-2xl" />
    </div>
  )
}

export function ProfessorCoursePage() {
  const { id } = useParams()
  const { toast } = useToast()
  const courseSwr = useSWR(`/api/courses/${id}`)
  const assignmentsSwr = useSWR(`/api/courses/${id}/assignments`)
  const groupsSwr = useSWR(`/api/courses/${id}/groups`)
  const rosterSwr = useSWR(`/api/courses/${id}/roster`)

  const [tab, setTab] = useState('assignments')
  const [studentLookup, setStudentLookup] = useState('')
  const [lookupError, setLookupError] = useState('')
  const [adding, setAdding] = useState(false)
  const [removeTarget, setRemoveTarget] = useState(null)
  const [removing, setRemoving] = useState(false)

  const course = courseSwr.data?.course
  const assignments = assignmentsSwr.data?.assignments || []
  const groups = groupsSwr.data?.groups || []
  const roster = rosterSwr.data?.roster || []

  async function refreshAll() {
    await Promise.all([courseSwr.mutate(), assignmentsSwr.mutate(), groupsSwr.mutate(), rosterSwr.mutate()])
  }

  async function addStudent(event) {
    event.preventDefault()
    const value = studentLookup.trim()
    if (!value) {
      setLookupError('Enter a student email or student ID')
      return
    }
    setAdding(true)
    setLookupError('')
    try {
      const body = value.includes('@') ? { email: value } : { studentId: value }
      const result = await api(`/api/courses/${id}/students`, { method: 'POST', body })
      setStudentLookup('')
      await refreshAll()
      toast({ title: `${result.student.name} enrolled`, description: `${result.student.studentId} · ${result.student.email}` })
    } catch (error) {
      setLookupError(error.message)
    } finally {
      setAdding(false)
    }
  }

  async function removeStudent() {
    if (!removeTarget) return
    setRemoving(true)
    try {
      await api(`/api/courses/${id}/students/${removeTarget.id}`, { method: 'DELETE' })
      await refreshAll()
      toast({ title: `${removeTarget.name} removed from ${course.code}` })
      setRemoveTarget(null)
    } catch (error) {
      toast({ tone: 'error', title: 'Could not remove the student', description: error.message })
    } finally {
      setRemoving(false)
    }
  }

  if (courseSwr.error) {
    return (
      <div>
        <BackLink to="/admin">Back to dashboard</BackLink>
        <Alert tone="danger" title="We could not open this course">
          {courseSwr.error.message}
        </Alert>
      </div>
    )
  }

  if (!course) return <CourseSkeleton />

  const counts = { assignments: assignments.length, groups: groups.length, roster: roster.length }

  return (
    <div>
      <BackLink to="/admin">Back to dashboard</BackLink>

      <Card className="rise p-6 sm:p-8">
        <div className="flex flex-col gap-7 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-semibold tracking-wide text-brand-dark">
                {course.code}
              </span>
              {course.term ? <span className="text-sm text-muted">{course.term}</span> : null}
            </div>
            <h1 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-ink">{course.title}</h1>
            <p className="mt-2 max-w-2xl text-pretty text-[15px] leading-relaxed text-muted">
              {course.description || 'No description yet — add one while editing the course.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 lg:shrink-0">
            <Button as={Link} to={`/admin/courses/${course.id}/edit`} variant="secondary" icon={Pencil}>
              Edit course
            </Button>
            <Button as={Link} to={`/admin/assignments/new?courseId=${course.id}`} icon={Plus}>
              New assignment
            </Button>
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Users}
          label="Students"
          value={course.studentCount}
          hint="Enrolled in this course"
        />
        <StatCard icon={UsersRound} label="Groups" value={course.groupCount} hint="Formed by students" />
        <StatCard
          icon={ListChecks}
          label="Assignments"
          value={course.assignmentCount}
          hint="Posted so far"
        />
        <StatCard
          icon={CheckCircle2}
          label="Acknowledged"
          value={`${course.progress.submitted}/${course.progress.total}`}
          hint={`${course.progress.percent}% of all submissions`}
          tone="success"
        />
      </div>

      <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Course sections">
        {TABS.map((item) => {
          const active = tab === item.key
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              id={`tab-${item.key}`}
              aria-selected={active}
              aria-controls={`panel-${item.key}`}
              onClick={() => setTab(item.key)}
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors',
                active
                  ? 'border-brand bg-brand-soft text-brand-dark'
                  : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
              )}
            >
              {item.label}
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-xs font-semibold',
                  active ? 'bg-brand text-white' : 'bg-ink/[0.06] text-muted'
                )}
              >
                {counts[item.key]}
              </span>
            </button>
          )
        })}
      </div>

      {tab === 'assignments' ? (
        <section className="mt-5" role="tabpanel" id="panel-assignments" aria-labelledby="tab-assignments">
          {assignmentsSwr.isLoading && !assignmentsSwr.data ? (
            <Skeleton className="h-72 w-full rounded-2xl" />
          ) : assignments.length === 0 ? (
            <EmptyState
              icon={ListChecks}
              title="No assignments yet"
              action={
                <Button as={Link} to={`/admin/assignments/new?courseId=${course.id}`} icon={Plus}>
                  Create an assignment
                </Button>
              }
            >
              Post individual or group work for this course. Students see it on their dashboard immediately.
            </EmptyState>
          ) : (
            <Card className="overflow-hidden p-0">
              <ul className="divide-y divide-line">
                {assignments.map((assignment) => (
                  <ProfessorAssignmentRow key={assignment.id} assignment={assignment} />
                ))}
              </ul>
            </Card>
          )}
        </section>
      ) : null}

      {tab === 'groups' ? (
        <section className="mt-5" role="tabpanel" id="panel-groups" aria-labelledby="tab-groups">
          {groupsSwr.isLoading && !groupsSwr.data ? (
            <Skeleton className="h-72 w-full rounded-2xl" />
          ) : groups.length === 0 ? (
            <EmptyState icon={UsersRound} title="No groups yet">
              Students form their own groups inside {course.code}. They will show up here with their leader and
              progress.
            </EmptyState>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {groups.map((group) => (
                <Card key={group.id} className="flex flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/admin/groups/${group.id}`}
                        className="block truncate font-display text-lg font-semibold text-ink hover:text-brand-dark"
                      >
                        {group.name}
                      </Link>
                      <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-muted">
                        <Crown className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                        {group.leaderName}
                      </p>
                    </div>
                    <Badge tone="neutral">{group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}</Badge>
                  </div>

                  <div className="mt-4 flex items-center gap-3">
                    <AvatarStack people={group.members} max={4} size="sm" />
                    <p className="min-w-0 truncate text-xs text-muted">
                      {group.members.map((member) => member.name).join(', ')}
                    </p>
                  </div>

                  <div className="mt-5">
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="font-medium text-ink">
                        {group.progress.submitted}/{group.progress.total} group assignments
                      </span>
                      <span className="text-muted">{group.progress.percent}%</span>
                    </div>
                    <ProgressBar
                      value={group.progress.percent}
                      tone={group.progress.percent === 100 && group.progress.total > 0 ? 'success' : 'brand'}
                      size="sm"
                      label={`${group.name} progress`}
                    />
                  </div>

                  <div className="mt-4 flex items-center justify-end border-t border-line pt-4">
                    <Link
                      to={`/admin/groups/${group.id}`}
                      className="inline-flex items-center gap-1 text-sm font-medium text-brand-dark hover:underline"
                    >
                      View group
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {tab === 'roster' ? (
        <section className="mt-5" role="tabpanel" id="panel-roster" aria-labelledby="tab-roster">
          <Card className="overflow-hidden p-0">
            <div className="border-b border-line px-5 py-4">
              <form onSubmit={addStudent} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <Field
                  label="Enroll a student by email or student ID"
                  htmlFor="enroll-student"
                  className="flex-1"
                >
                  <Input
                    id="enroll-student"
                    value={studentLookup}
                    onChange={(event) => {
                      setStudentLookup(event.target.value)
                      if (lookupError) setLookupError('')
                    }}
                    placeholder="sara@joineazy.dev or S1006"
                    autoComplete="off"
                    invalid={Boolean(lookupError)}
                  />
                </Field>
                <Button type="submit" icon={UserPlus} loading={adding} className="sm:mb-0.5">
                  Enroll student
                </Button>
              </form>
              {lookupError ? (
                <Alert tone="danger" className="mt-3">
                  {lookupError}
                </Alert>
              ) : null}
              <p className="mt-3 text-xs leading-relaxed text-muted">
                Removing a student also takes them out of their group. If they were the leader, the next member
                takes over.
              </p>
            </div>

            {rosterSwr.isLoading && !rosterSwr.data ? (
              <div className="space-y-3 p-5">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : roster.length === 0 ? (
              <div className="p-6">
                <EmptyState icon={BookOpen} title="No students enrolled" className="border-0 bg-transparent">
                  Enroll students above to give them access to this course and its assignments.
                </EmptyState>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {roster.map((student) => (
                  <li key={student.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
                    <div className="flex min-w-0 flex-1 items-center gap-3 sm:min-w-56">
                      <Avatar name={student.name} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{student.name}</p>
                        <p className="truncate text-xs text-muted">
                          {student.studentId} · {student.email}
                        </p>
                      </div>
                    </div>

                    <div className="w-32 shrink-0">
                      {student.group ? (
                        <Badge tone="brand" icon={Users}>
                          <span className="max-w-24 truncate">{student.group.name}</span>
                        </Badge>
                      ) : (
                        <Badge tone="neutral">No group</Badge>
                      )}
                    </div>

                    <div className="w-40 shrink-0">
                      <div className="mb-1 flex items-center justify-between text-xs text-muted">
                        <span>Individual work</span>
                        <span className="font-medium text-ink">
                          {student.individual.submitted}/{student.individual.total}
                        </span>
                      </div>
                      <ProgressBar
                        value={student.individual.percent}
                        size="sm"
                        tone={student.individual.percent === 100 && student.individual.total > 0 ? 'success' : 'brand'}
                        label={`${student.name} individual progress`}
                      />
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      icon={Trash2}
                      onClick={() => setRemoveTarget(student)}
                      aria-label={`Remove ${student.name} from the course`}
                      className="ml-auto"
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      ) : null}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => (removing ? null : setRemoveTarget(null))}
        onConfirm={removeStudent}
        title={removeTarget ? `Remove ${removeTarget.name}?` : ''}
        description={
          removeTarget
            ? `${removeTarget.name} loses access to ${course.code} and leaves any group they are in. Their past acknowledgments stay in the records.`
            : ''
        }
        confirmLabel="Remove student"
        tone="danger"
        loading={removing}
      />
    </div>
  )
}
