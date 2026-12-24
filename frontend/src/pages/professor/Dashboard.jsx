import { Link } from 'react-router-dom'
import useSWR from 'swr'
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Plus,
  Users,
  UsersRound,
} from 'lucide-react'
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  ProgressBar,
  Skeleton,
  StatCard,
} from '../../components/ui'
import { dueLabel, formatDate, greeting, timeAgo } from '../../format'

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-56" />
        <Skeleton className="h-9 w-80" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-32 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Skeleton className="h-56 rounded-2xl" />
        <Skeleton className="h-56 rounded-2xl" />
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    </div>
  )
}

export function ProfessorDashboard() {
  const { data, error, isLoading, mutate } = useSWR('/api/dashboard/professor')

  if (isLoading && !data) return <DashboardSkeleton />

  if (error && !data) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Alert tone="danger" title="We could not load your dashboard">
          {error.message}
        </Alert>
        <Button className="mt-4" variant="secondary" onClick={() => mutate()}>
          Try again
        </Button>
      </div>
    )
  }

  if (!data) return null

  const { summary, courses, attention, recent, greetingName } = data

  return (
    <div>
      <PageHeader
        eyebrow={formatDate(new Date())}
        title={`${greeting()}, ${greetingName}`}
        description="Here is how submissions are moving across the courses you teach."
        actions={
          <>
            <Button as={Link} to="/admin/courses/new" variant="secondary" icon={Plus}>
              New course
            </Button>
            <Button as={Link} to="/admin/assignments/new" icon={Plus}>
              New assignment
            </Button>
          </>
        }
      />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={BookOpen}
          label="Courses"
          value={summary.courses}
          hint={`${summary.students} ${summary.students === 1 ? 'student' : 'students'} enrolled`}
        />
        <StatCard icon={UsersRound} label="Groups" value={summary.groups} hint="Across your courses" tone="brand" />
        <StatCard
          icon={CheckCircle2}
          label="Acknowledged"
          value={`${summary.submitted}/${summary.total}`}
          hint={`${summary.percent}% of all submissions`}
          tone="success"
        />
        <StatCard
          icon={AlertTriangle}
          label="Overdue"
          value={summary.overdue}
          hint="Submissions past the deadline"
          tone="danger"
        />
      </div>

      <section className="mt-9">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Courses you teach</h2>
          {courses.length > 0 ? (
            <Link to="/admin/assignments" className="text-sm font-medium text-brand-dark hover:underline">
              All assignments
            </Link>
          ) : null}
        </div>

        {courses.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Create your first course"
            action={
              <Button as={Link} to="/admin/courses/new" icon={Plus}>
                New course
              </Button>
            }
          >
            Courses hold your students, their groups and the assignments they acknowledge.
          </EmptyState>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {courses.map((course, index) => (
              <Card
                key={course.id}
                as={Link}
                to={`/admin/courses/${course.id}`}
                style={{ animationDelay: `${index * 70}ms` }}
                className="rise group flex flex-col p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-pop"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-brand-soft px-2 py-1 text-xs font-semibold tracking-wide text-brand-dark">
                    {course.code}
                  </span>
                  {course.needsAttention > 0 ? (
                    <Badge tone="danger" icon={AlertTriangle}>
                      {course.needsAttention} overdue
                    </Badge>
                  ) : null}
                </div>
                <h3 className="mt-3 text-lg font-semibold leading-snug text-ink transition-colors group-hover:text-brand-dark">
                  {course.title}
                </h3>
                <p className="mt-0.5 text-sm text-muted">{course.term || 'Current term'}</p>

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-4 w-4" aria-hidden="true" />
                    {course.studentCount} {course.studentCount === 1 ? 'student' : 'students'}
                  </span>
                  <span>
                    {course.groupCount} {course.groupCount === 1 ? 'group' : 'groups'}
                  </span>
                  <span>
                    {course.assignmentCount} {course.assignmentCount === 1 ? 'assignment' : 'assignments'}
                  </span>
                </div>

                <div className="mt-5">
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-medium text-ink">
                      {course.progress.submitted}/{course.progress.total} acknowledged
                    </span>
                    <span className="text-muted">{course.progress.percent}%</span>
                  </div>
                  <ProgressBar
                    value={course.progress.percent}
                    tone={course.progress.percent === 100 && course.progress.total > 0 ? 'success' : 'brand'}
                    label={`${course.title} completion`}
                  />
                </div>

                <div className="mt-4 flex items-center justify-end border-t border-line pt-4">
                  <span className="inline-flex items-center gap-1 text-sm font-medium text-brand-dark">
                    Open course
                    <ArrowRight
                      className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <div className="mt-9 grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-ink">Needs attention</h2>
            <span className="text-sm text-muted">{attention.length}</span>
          </div>

          {attention.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Every assignment is fully acknowledged. Nothing needs a nudge.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {attention.map((assignment) => (
                <li key={assignment.id}>
                  <Link
                    to={`/admin/assignments/${assignment.id}`}
                    className="group flex items-center gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-canvas"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-pretty text-sm font-semibold leading-snug text-ink transition-colors group-hover:text-brand-dark">
                        {assignment.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {assignment.courseCode} · {dueLabel(assignment.dueAt)}
                      </p>
                    </div>
                    <div className="w-28 shrink-0">
                      <ProgressBar
                        value={assignment.progress.percent}
                        tone={assignment.progress.overdue > 0 ? 'danger' : 'amber'}
                        size="sm"
                        label={`${assignment.title} completion`}
                      />
                      <p className="mt-1.5 text-right text-xs text-muted">
                        {assignment.progress.submitted}/{assignment.progress.total}
                      </p>
                    </div>
                    {assignment.progress.overdue > 0 ? (
                      <Badge tone="danger">{assignment.progress.overdue} overdue</Badge>
                    ) : (
                      <Badge tone="amber" icon={Clock}>
                        pending
                      </Badge>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-ink">Recent acknowledgments</h2>
            <span className="text-sm text-muted">{recent.length}</span>
          </div>

          {recent.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No submissions have been acknowledged yet.</p>
          ) : (
            <ul className="mt-4 space-y-1">
              {recent.map((item, index) => (
                <li key={`${item.id}-${item.at}-${index}`}>
                  <Link
                    to={`/admin/assignments/${item.assignmentId}`}
                    className="group flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-canvas"
                  >
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-success-soft text-success">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-snug text-ink">
                        <span className="group-hover:text-brand-dark">{item.who}</span>
                      </p>
                      <p className="truncate text-xs text-muted">
                        {item.courseCode} · {item.assignmentTitle}
                      </p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-xs text-muted">{timeAgo(item.at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
