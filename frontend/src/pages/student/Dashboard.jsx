import { useState } from 'react'
import { Link } from 'react-router-dom'
import useSWR from 'swr'
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Users,
} from 'lucide-react'
import { api } from '../../api'
import { StudentAssignmentRow } from '../../components/AssignmentRow'
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  ProgressBar,
  ProgressRing,
  Skeleton,
  cn,
  useToast,
} from '../../components/ui'
import { dueLabel, formatDate, greeting } from '../../format'

function SummaryTile({ icon: Icon, tone, value, label }) {
  const tones = {
    success: 'bg-success-soft text-success',
    amber: 'bg-amber-soft text-amber',
    danger: 'bg-danger-soft text-danger',
  }
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-canvas px-3.5 py-3">
      <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', tones[tone])}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div>
        <p className="font-display text-xl font-semibold leading-none tracking-tight text-ink">{value}</p>
        <p className="mt-1 text-xs font-medium text-muted">{label}</p>
      </div>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-9 w-72" />
      </div>
      <Skeleton className="h-56 w-full rounded-3xl" />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <Skeleton className="h-56 rounded-2xl" />
        <Skeleton className="h-56 rounded-2xl" />
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    </div>
  )
}

export function StudentDashboard() {
  const { data, error, isLoading, mutate } = useSWR('/api/dashboard/student')
  const { toast } = useToast()
  const [busyInvite, setBusyInvite] = useState(null)

  async function respondInvite(invite, action) {
    setBusyInvite(`${invite.id}:${action}`)
    try {
      await api(`/api/invites/${invite.id}/${action}`, { method: 'POST' })
      toast({
        title: action === 'accept' ? `You joined ${invite.groupName}` : 'Invite declined',
        description: action === 'accept' ? `${invite.courseCode} · ${invite.courseTitle}` : undefined,
      })
      await mutate()
    } catch (err) {
      toast({ tone: 'error', title: 'Could not update the invite', description: err.message })
    } finally {
      setBusyInvite(null)
    }
  }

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

  const { summary, courses, invites, upNext, greetingName } = data
  const dueText =
    summary.total === 0
      ? 'Assignments appear here as soon as your professors post them.'
      : summary.dueSoon > 0
        ? `You have ${summary.dueSoon} ${summary.dueSoon === 1 ? 'assignment' : 'assignments'} due in the next 7 days.`
        : 'Nothing is due in the next 7 days. Good place to get ahead.'

  return (
    <div>
      <PageHeader
        eyebrow={formatDate(new Date())}
        title={`${greeting()}, ${greetingName}`}
        description={dueText}
        actions={
          <Button as={Link} to="/assignments" variant="secondary" iconRight={ArrowRight}>
            All assignments
          </Button>
        }
      />

      {summary.total > 0 ? (
        <Card className="rise p-6 sm:p-8">
          <div className="flex flex-col gap-7 md:flex-row md:items-center">
            <ProgressRing
              value={summary.percent}
              size={148}
              stroke={13}
              tone={summary.percent === 100 ? 'success' : 'brand'}
              label={`${summary.percent}% of assignments acknowledged`}
              className="mx-auto md:mx-0"
            >
              <span className="font-display text-4xl font-semibold tracking-tight text-ink">{summary.percent}%</span>
              <span className="text-xs font-medium text-muted">acknowledged</span>
            </ProgressRing>

            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-dark">This semester</p>
              <h2 className="mt-1.5 text-balance font-display text-2xl font-semibold tracking-tight text-ink">
                {summary.overdue > 0
                  ? `${summary.overdue} ${summary.overdue === 1 ? 'assignment needs' : 'assignments need'} attention`
                  : summary.pending === 0
                    ? 'Everything is acknowledged'
                    : 'You are on track'}
              </h2>
              <p className="mt-1.5 text-pretty text-[15px] text-muted">
                You have acknowledged {summary.submitted} of {summary.total} assignments across {summary.courses}{' '}
                {summary.courses === 1 ? 'course' : 'courses'}.
              </p>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <SummaryTile icon={CheckCircle2} tone="success" value={summary.submitted} label="Submitted" />
                <SummaryTile icon={Clock} tone="amber" value={summary.pending} label="Pending" />
                <SummaryTile icon={AlertTriangle} tone="danger" value={summary.overdue} label="Overdue" />
              </div>
            </div>
          </div>
        </Card>
      ) : null}

      {invites.length > 0 ? (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold text-ink">Invitations</h2>
          <div className="grid gap-3">
            {invites.map((invite) => (
              <Card key={invite.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-dark">
                    <Users className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      {invite.groupName}{' '}
                      <span className="font-normal text-muted">
                        · {invite.courseCode} {invite.courseTitle}
                      </span>
                    </p>
                    <p className="mt-0.5 text-sm text-muted">
                      {invite.inviterName} invited you · {invite.memberCount}{' '}
                      {invite.memberCount === 1 ? 'member' : 'members'}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    size="sm"
                    loading={busyInvite === `${invite.id}:accept`}
                    onClick={() => respondInvite(invite, 'accept')}
                  >
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={busyInvite === `${invite.id}:decline`}
                    onClick={() => respondInvite(invite, 'decline')}
                  >
                    Decline
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Your courses</h2>
          <span className="text-sm text-muted">
            {courses.length} {courses.length === 1 ? 'course' : 'courses'}
          </span>
        </div>

        {courses.length === 0 ? (
          <EmptyState icon={BookOpen} title="No courses yet">
            You are not enrolled in any course yet. Ask your professor to add you to a course — its assignments will
            show up here.
          </EmptyState>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {courses.map((course, index) => (
              <Card
                key={course.id}
                as={Link}
                to={`/courses/${course.id}`}
                style={{ animationDelay: `${index * 70}ms` }}
                className="rise group flex flex-col p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-pop"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-brand-soft px-2 py-1 text-xs font-semibold tracking-wide text-brand-dark">
                    {course.code}
                  </span>
                  {course.group ? (
                    <Badge tone="brand" icon={Users}>
                      {course.group.name}
                    </Badge>
                  ) : (
                    <Badge tone="neutral" icon={Users}>
                      No group
                    </Badge>
                  )}
                </div>
                <h3 className="mt-3 text-lg font-semibold leading-snug text-ink transition-colors group-hover:text-brand-dark">
                  {course.title}
                </h3>
                <p className="mt-0.5 text-sm text-muted">
                  {course.professorName}
                  {course.term ? ` · ${course.term}` : ''}
                </p>

                <div className="mt-5">
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-medium text-ink">
                      {course.progress.submitted}/{course.progress.total} acknowledged
                    </span>
                    <span className="text-muted">{course.progress.percent}%</span>
                  </div>
                  <ProgressBar
                    value={course.progress.percent}
                    tone={course.allSubmitted ? 'success' : 'brand'}
                    label={`${course.title} progress`}
                  />
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-line pt-4 text-sm">
                  {course.allSubmitted ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-success">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      All caught up
                    </span>
                  ) : course.nextDueAt ? (
                    <span className="inline-flex items-center gap-1.5 text-muted">
                      <Clock className="h-4 w-4" aria-hidden="true" />
                      {dueLabel(course.nextDueAt)}
                    </span>
                  ) : (
                    <span className="text-muted">No deadlines</span>
                  )}
                  <ArrowRight
                    className="h-4 w-4 text-muted/60 transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                    aria-hidden="true"
                  />
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="mt-9">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Up next</h2>
          {upNext.length > 0 ? (
            <Link to="/assignments" className="text-sm font-medium text-brand-dark hover:underline">
              View all
            </Link>
          ) : null}
        </div>

        {upNext.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="Nothing left to acknowledge">
            {summary.total === 0
              ? 'Your assignments will show up here once your professors post them.'
              : 'You have acknowledged every assignment currently visible to you. Nice work.'}
          </EmptyState>
        ) : (
          <Card className="overflow-hidden p-0">
            <ul className="divide-y divide-line">
              {upNext.map((assignment) => (
                <StudentAssignmentRow key={assignment.id} assignment={assignment} showCourse />
              ))}
            </ul>
          </Card>
        )}
      </section>
    </div>
  )
}
