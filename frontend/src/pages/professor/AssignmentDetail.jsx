import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import useSWR, { useSWRConfig } from 'swr'
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Pencil,
  Trash2,
  Users,
  UsersRound,
} from 'lucide-react'
import { api } from '../../api'
import {
  Alert,
  Avatar,
  BackLink,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ProgressRing,
  Skeleton,
  StatusBadge,
  TypeBadge,
  cn,
  useToast,
} from '../../components/ui'
import { dueLabel, formatWhen } from '../../format'

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'pending', label: 'Pending' },
  { key: 'overdue', label: 'Overdue' },
]

export function ProfessorAssignmentPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { mutate: globalMutate } = useSWRConfig()
  const [status, setStatus] = useState('all')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const key = `/api/assignments/${id}${status === 'all' ? '' : `?status=${status}`}`
  const { data, error, mutate } = useSWR(key, { keepPreviousData: true })
  const assignment = data?.assignment

  async function removeAssignment() {
    setDeleting(true)
    try {
      await api(`/api/assignments/${assignment.id}`, { method: 'DELETE' })
      await Promise.all([
        globalMutate('/api/assignments'),
        globalMutate(`/api/courses/${assignment.courseId}`),
        globalMutate(`/api/courses/${assignment.courseId}/assignments`),
        globalMutate('/api/dashboard/professor'),
      ])
      toast({ title: 'Assignment deleted', description: assignment.title })
      navigate(`/admin/courses/${assignment.courseId}`)
    } catch (err) {
      toast({ tone: 'error', title: 'Could not delete the assignment', description: err.message })
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  if (error && !data) {
    return (
      <div>
        <BackLink to="/admin/assignments">Back to assignments</BackLink>
        <Alert tone="danger" title="We could not open this assignment">
          {error.message}
        </Alert>
      </div>
    )
  }

  if (!assignment) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-4 w-32" />
        <div className="space-y-3">
          <Skeleton className="h-6 w-48 rounded-full" />
          <Skeleton className="h-10 w-2/3" />
        </div>
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      </div>
    )
  }

  const isGroup = assignment.submissionType === 'group'
  const { counts, progress } = assignment
  const targetWord = isGroup ? 'groups' : 'students'

  return (
    <div>
      <BackLink to={`/admin/courses/${assignment.courseId}`}>Back to {assignment.courseCode}</BackLink>

      <header className="mb-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-semibold tracking-wide text-brand-dark">
            {assignment.courseCode}
          </span>
          <TypeBadge type={assignment.submissionType} />
          {isGroup ? (
            <Badge
              tone={assignment.groupTargeting === 'selected' ? 'brand' : 'neutral'}
              icon={assignment.groupTargeting === 'selected' ? Users : UsersRound}
            >
              {assignment.groupTargeting === 'selected'
                ? `${counts.total} selected ${counts.total === 1 ? 'group' : 'groups'}`
                : 'All groups'}
            </Badge>
          ) : null}
          <Badge tone={assignment.isPastDue ? 'amber' : 'success'} icon={assignment.isPastDue ? Clock : CheckCircle2}>
            {assignment.isPastDue ? 'Past due' : 'Open'}
          </Badge>
        </div>

        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-balance text-3xl font-semibold tracking-tight text-ink">{assignment.title}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                Due {formatWhen(assignment.dueAt)}
              </span>
              <span
                className={cn('font-medium', assignment.isPastDue ? 'text-danger' : 'text-success')}
              >
                {dueLabel(assignment.dueAt)}
              </span>
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Button
              as={Link}
              to={`/admin/assignments/${assignment.id}/edit`}
              variant="secondary"
              icon={Pencil}
            >
              Edit
            </Button>
            <Button variant="danger" icon={Trash2} onClick={() => setConfirmDelete(true)}>
              Delete
            </Button>
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card className="rise p-6">
            <h2 className="text-lg font-semibold text-ink">Brief</h2>
            <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-muted">
              {assignment.description || 'No extra description was added for this assignment.'}
            </p>
            {isGroup ? (
              <div className="mt-5 flex items-start gap-3 rounded-2xl bg-canvas p-4">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-brand-dark" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    {assignment.groupTargeting === 'selected'
                      ? 'Assigned to specific groups'
                      : 'Assigned to every group in the course'}
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted">
                    {assignment.groupTargeting === 'selected'
                      ? assignment.targets.length > 0
                        ? assignment.targets.map((target) => target.name).join(', ')
                        : 'The groups this was assigned to no longer exist.'
                      : 'Groups formed later are included automatically.'}
                  </p>
                </div>
              </div>
            ) : null}
            <div className="mt-5 border-t border-line pt-4">
              <Button
                as="a"
                href={assignment.oneDriveUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="secondary"
                iconRight={ExternalLink}
              >
                Open OneDrive folder
              </Button>
            </div>
          </Card>

          <Card className="rise overflow-hidden p-0">
            <div className="flex flex-col gap-4 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-ink">Submissions</h2>
                <p className="text-sm text-muted">
                  {counts.total} {targetWord} · filter by status
                </p>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter submissions by status">
                {STATUS_TABS.map((item) => {
                  const active = status === item.key
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStatus(item.key)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                        active
                          ? 'border-brand bg-brand-soft text-brand-dark'
                          : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                      )}
                    >
                      {item.label}
                      <span className={cn('font-semibold', active ? 'text-brand-dark' : 'text-ink')}>
                        {counts[item.key]}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {assignment.targets.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={isGroup ? Users : CheckCircle2}
                  title={
                    status === 'all'
                      ? `No ${targetWord} yet`
                      : `No ${status} submissions`
                  }
                  className="border-0 bg-transparent"
                >
                  {status === 'all'
                    ? isGroup
                      ? assignment.groupTargeting === 'selected'
                        ? 'The groups this assignment was given to no longer exist.'
                        : 'Students create groups inside the course — groups appear here as soon as they do.'
                      : 'Enroll students in the course to start tracking submissions.'
                    : 'Try another filter to see the rest of the submissions.'}
                </EmptyState>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {assignment.targets.map((target) =>
                  isGroup ? (
                    <li key={target.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-dark">
                        <Users className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">
                          <Link to={`/admin/groups/${target.id}`} className="hover:text-brand-dark hover:underline">
                            {target.name}
                          </Link>
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          Led by {target.leaderName} ·{' '}
                          {target.members.map((member) => member.name).join(', ')}
                        </p>
                      </div>
                      <div className="text-right">
                        <StatusBadge status={target.status} />
                        {target.submittedAt ? (
                          <p className="mt-1 text-xs text-muted">
                            Acknowledged by {target.submittedByName} · {formatWhen(target.submittedAt)}
                          </p>
                        ) : null}
                      </div>
                    </li>
                  ) : (
                    <li key={target.id} className="flex items-center gap-3 px-5 py-3.5">
                      <Avatar name={target.name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">{target.name}</p>
                        <p className="truncate text-xs text-muted">
                          {target.studentId} · {target.email}
                        </p>
                      </div>
                      <div className="text-right">
                        <StatusBadge status={target.status} />
                        {target.submittedAt ? (
                          <p className="mt-1 text-xs text-muted">{formatWhen(target.submittedAt)}</p>
                        ) : null}
                      </div>
                    </li>
                  )
                )}
              </ul>
            )}
          </Card>
        </div>

        <aside>
          <Card className="rise p-6">
            <h2 className="text-lg font-semibold text-ink">Progress</h2>
            <div className="mt-5 flex flex-col items-center">
              <ProgressRing
                value={progress.percent}
                size={148}
                stroke={13}
                tone={progress.percent === 100 ? 'success' : progress.overdue > 0 ? 'amber' : 'brand'}
                label={`${progress.percent}% of ${targetWord} acknowledged`}
              >
                <span className="font-display text-4xl font-semibold tracking-tight text-ink">
                  {progress.percent}%
                </span>
                <span className="text-xs font-medium text-muted">
                  {progress.submitted} of {progress.total}
                </span>
              </ProgressRing>
              <p className="mt-3 text-center text-sm text-muted">
                {progress.total === 0
                  ? `No ${targetWord} to track yet.`
                  : progress.submitted === progress.total
                    ? `Every ${isGroup ? 'group has' : 'student has'} acknowledged.`
                    : `${progress.remaining} ${isGroup ? 'group' : 'student'}${progress.remaining === 1 ? '' : 's'} still to acknowledge.`}
              </p>
            </div>

            <div className="mt-6 space-y-3 border-t border-line pt-5">
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-muted">
                  <span className="h-2.5 w-2.5 rounded-full bg-success-bright" aria-hidden="true" />
                  Submitted
                </span>
                <span className="font-semibold text-ink">{counts.submitted}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-muted">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-bright" aria-hidden="true" />
                  Pending
                </span>
                <span className="font-semibold text-ink">{counts.pending}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-muted">
                  <span className="h-2.5 w-2.5 rounded-full bg-danger" aria-hidden="true" />
                  Overdue
                </span>
                <span className="font-semibold text-ink">{counts.overdue}</span>
              </div>
            </div>

            {counts.overdue > 0 ? (
              <Alert tone="amber" icon={AlertTriangle} className="mt-5">
                {counts.overdue} {isGroup ? 'group' : 'student'}
                {counts.overdue === 1 ? ' is' : 's are'} past the deadline without an acknowledgment.
              </Alert>
            ) : null}
          </Card>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => (deleting ? null : setConfirmDelete(false))}
        onConfirm={removeAssignment}
        title="Delete this assignment?"
        description={`"${assignment.title}" and every acknowledgment on it will be removed. This cannot be undone.`}
        confirmLabel="Delete assignment"
        tone="danger"
        loading={deleting}
      />
    </div>
  )
}
