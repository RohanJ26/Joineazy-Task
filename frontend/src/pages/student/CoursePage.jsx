import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import useSWR from 'swr'
import { ArrowRight, Crown, GraduationCap, ListChecks, Users } from 'lucide-react'
import { api } from '../../api'
import { StudentAssignmentRow } from '../../components/AssignmentRow'
import {
  Alert,
  AvatarStack,
  BackLink,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  ProgressRing,
  Skeleton,
  useToast,
} from '../../components/ui'

function CourseSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-52 w-full rounded-3xl" />
      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    </div>
  )
}

export function StudentCoursePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const courseSwr = useSWR(`/api/courses/${id}`)
  const assignmentsSwr = useSWR(`/api/courses/${id}/assignments`)
  const groupsSwr = useSWR(`/api/courses/${id}/groups`)

  const [name, setName] = useState('')
  const [nameError, setNameError] = useState('')
  const [createError, setCreateError] = useState('')
  const [creating, setCreating] = useState(false)

  const course = courseSwr.data?.course
  const assignments = assignmentsSwr.data?.assignments || []
  const group = groupsSwr.data?.group || null
  const hasGroupWork = assignments.some((item) => item.submissionType === 'group')

  async function createGroup(event) {
    event.preventDefault()
    if (name.trim().length < 2) {
      setNameError('Group name must be at least 2 characters')
      return
    }
    setCreating(true)
    setCreateError('')
    try {
      const result = await api(`/api/courses/${id}/groups`, { method: 'POST', body: { name: name.trim() } })
      await Promise.all([groupsSwr.mutate(), courseSwr.mutate(), assignmentsSwr.mutate()])
      toast({
        title: `Group ${result.group.name} created`,
        description: 'You are the group leader. Invite your classmates next.',
      })
      navigate(`/groups/${result.group.id}`)
    } catch (error) {
      setCreateError(error.message)
    } finally {
      setCreating(false)
    }
  }

  if (courseSwr.error) {
    return (
      <div>
        <BackLink to="/">Back to dashboard</BackLink>
        <Alert tone="danger" title="We could not open this course">
          {courseSwr.error.message}
        </Alert>
      </div>
    )
  }

  if (!course) return <CourseSkeleton />

  return (
    <div>
      <BackLink to="/">Back to dashboard</BackLink>

      <Card className="rise p-6 sm:p-8">
        <div className="flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-semibold tracking-wide text-brand-dark">
                {course.code}
              </span>
              {course.term ? <span className="text-sm text-muted">{course.term}</span> : null}
            </div>
            <h1 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-ink">{course.title}</h1>
            <p className="mt-2 max-w-2xl text-pretty text-[15px] leading-relaxed text-muted">
              {course.description || `${course.professorName} teaches this course.`}
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
                {course.professorName}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {course.studentCount} {course.studentCount === 1 ? 'student' : 'students'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {course.groupCount} {course.groupCount === 1 ? 'group' : 'groups'}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-5 rounded-2xl border border-line bg-canvas p-4 lg:shrink-0">
            <ProgressRing
              value={course.progress.percent}
              size={92}
              stroke={10}
              tone={course.progress.percent === 100 ? 'success' : 'brand'}
              label={`${course.progress.percent}% of this course acknowledged`}
            >
              <span className="font-display text-xl font-semibold tracking-tight text-ink">
                {course.progress.percent}%
              </span>
            </ProgressRing>
            <div>
              <p className="text-sm font-semibold text-ink">
                {course.progress.submitted} of {course.progress.total}
              </p>
              <p className="text-sm text-muted">acknowledged</p>
            </div>
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-ink">Assignments</h2>
            <span className="text-sm text-muted">
              {assignments.length} {assignments.length === 1 ? 'assignment' : 'assignments'}
            </span>
          </div>

          {assignmentsSwr.isLoading && !assignmentsSwr.data ? (
            <Skeleton className="h-64 w-full rounded-2xl" />
          ) : assignments.length === 0 ? (
            <EmptyState icon={ListChecks} title="No assignments yet">
              When your professor posts work for this course it will show up here.
            </EmptyState>
          ) : (
            <Card className="overflow-hidden p-0">
              <ul className="divide-y divide-line">
                {assignments.map((assignment) => (
                  <StudentAssignmentRow key={assignment.id} assignment={assignment} />
                ))}
              </ul>
            </Card>
          )}
        </section>

        <aside>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-ink">Your group</h2>
            {group ? (
              <span className="text-sm text-muted">
                {groupsSwr.data?.groupCount || 0} in this course
              </span>
            ) : null}
          </div>

          {group ? (
            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="flex min-w-0 items-center gap-2 font-display text-xl font-semibold text-ink">
                  <Users className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                  <span className="truncate">{group.name}</span>
                </p>
                {group.isLeader ? (
                  <Badge tone="brand" icon={Crown}>
                    Leader
                  </Badge>
                ) : (
                  <Badge tone="neutral">Member</Badge>
                )}
              </div>
              <p className="mt-1.5 text-sm text-muted">
                Led by {group.leaderName} · {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
              </p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <AvatarStack people={group.members} max={5} size="md" />
                <Button as={Link} to={`/groups/${group.id}`} variant="soft" size="sm" iconRight={ArrowRight}>
                  Open group
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="p-5">
              <p className="text-sm leading-relaxed text-muted">
                You are not in a group for this course yet. Group assignments can only be acknowledged by a group
                leader, so create or join one first.
              </p>
              {hasGroupWork ? (
                <Alert tone="amber" className="mt-3">
                  Group work in this course is waiting on a group.
                </Alert>
              ) : null}

              <form onSubmit={createGroup} noValidate className="mt-4 space-y-3">
                {createError ? <Alert tone="danger">{createError}</Alert> : null}
                <Field label="Group name" htmlFor="group-name" error={nameError}>
                  <Input
                    id="group-name"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value)
                      if (nameError) setNameError('')
                    }}
                    onBlur={() => {
                      if (name.trim().length > 0 && name.trim().length < 2) {
                        setNameError('Group name must be at least 2 characters')
                      }
                    }}
                    placeholder="e.g. Null Pointers"
                    maxLength={60}
                    invalid={Boolean(nameError)}
                    aria-describedby={nameError ? 'group-name-error' : undefined}
                  />
                </Field>
                <Button type="submit" className="w-full" loading={creating}>
                  Create group
                </Button>
                <p className="text-xs leading-relaxed text-muted">
                  You become the group leader. Invite classmates by email or student ID from the group page.
                </p>
              </form>
            </Card>
          )}
        </aside>
      </div>
    </div>
  )
}
