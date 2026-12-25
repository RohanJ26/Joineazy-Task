import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import useSWR from 'swr'
import { CalendarDays, Check, CheckCircle2, Crown, ExternalLink, Users } from 'lucide-react'
import { api } from '../../api'
import {
  Alert,
  Avatar,
  BackLink,
  Badge,
  Button,
  Card,
  Skeleton,
  StatusBadge,
  SuccessCheck,
  TypeBadge,
  cn,
  useToast,
} from '../../components/ui'
import { dueLabel, formatWhen } from '../../format'

function AssignmentSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-4 w-32" />
      <div className="space-y-3">
        <Skeleton className="h-6 w-48 rounded-full" />
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-5 w-64" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  )
}

export function StudentAssignmentPage() {
  const { id } = useParams()
  const { toast } = useToast()
  const { data, error, mutate } = useSWR(`/api/assignments/${id}`)
  const [step, setStep] = useState('idle')
  const [acknowledging, setAcknowledging] = useState(false)
  const [actionError, setActionError] = useState('')

  const assignment = data?.assignment

  async function acknowledge() {
    setAcknowledging(true)
    setActionError('')
    try {
      const result = await api(`/api/assignments/${assignment.id}/acknowledge`, {
        method: 'POST',
        body: { acknowledged: true },
      })
      await mutate()
      setStep('idle')
      toast({
        title: 'Submission acknowledged',
        description:
          result.scope === 'group'
            ? `Reflected for every member of ${assignment.group.name}.`
            : 'Your professor can see it now.',
      })
    } catch (err) {
      setActionError(err.message)
      if (err.status === 409) mutate()
    } finally {
      setAcknowledging(false)
    }
  }

  if (error && !data) {
    return (
      <div>
        <BackLink to="/assignments">Back to assignments</BackLink>
        <Alert tone="danger" title="We could not open this assignment">
          {error.message}
        </Alert>
      </div>
    )
  }

  if (!assignment) return <AssignmentSkeleton />

  const isGroup = assignment.submissionType === 'group'
  const isSubmitted = assignment.submitted
  const group = assignment.group

  return (
    <div>
      <BackLink to={`/courses/${assignment.courseId}`}>Back to {assignment.courseCode}</BackLink>

      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-semibold tracking-wide text-brand-dark">
            {assignment.courseCode}
          </span>
          <TypeBadge type={assignment.submissionType} />
          <StatusBadge status={assignment.status} />
          {isGroup && assignment.groupTargeting === 'selected' ? (
            <Badge tone="neutral" icon={Users}>
              Given to {group?.name || 'your group'}
            </Badge>
          ) : null}
        </div>
        <h1 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-ink">{assignment.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            Due {formatWhen(assignment.dueAt)}
          </span>
          <span
            className={cn(
              'font-medium',
              assignment.status === 'overdue'
                ? 'text-danger'
                : assignment.status === 'pending'
                  ? 'text-amber'
                  : 'text-success'
            )}
          >
            {isSubmitted ? `Acknowledged ${formatWhen(assignment.submittedAt)}` : dueLabel(assignment.dueAt)}
          </span>
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-6">
          <Card className="rise p-6">
            <h2 className="text-lg font-semibold text-ink">Assignment brief</h2>
            <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-muted">
              {assignment.description || 'No extra description was added for this assignment.'}
            </p>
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
              <p className="mt-2 text-xs text-muted">Upload your file to the shared folder first. It opens in a new tab.</p>
            </div>
          </Card>

          {isGroup && group ? (
            <Card className="rise p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-ink">Group submission</h2>
                <Badge tone="brand" icon={Users}>
                  {group.name}
                </Badge>
              </div>
              <p className="mt-1.5 text-sm text-muted">
                {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'} · Led by {group.leaderName}
              </p>

              <ul className="mt-4 space-y-3">
                {group.members.map((member) => (
                  <li key={member.id} className="flex items-center gap-3">
                    <Avatar name={member.name} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-ink">
                        <span className="truncate">{member.name}</span>
                        {member.isLeader ? (
                          <Badge tone="brand" icon={Crown}>
                            Leader
                          </Badge>
                        ) : null}
                      </p>
                      <p className="text-xs text-muted">{member.studentId}</p>
                    </div>
                    {member.acknowledged ? (
                      <span className="pop inline-flex items-center gap-1.5 text-sm font-medium text-success">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Acknowledged
                      </span>
                    ) : member.isLeader ? (
                      <span className="text-xs font-medium text-amber">Can acknowledge</span>
                    ) : (
                      <span className="text-xs text-muted">Waiting for leader</span>
                    )}
                  </li>
                ))}
              </ul>

              {!isSubmitted ? (
                <p className="mt-4 rounded-xl bg-canvas px-3.5 py-3 text-xs leading-relaxed text-muted">
                  Only {group.leaderName} can acknowledge this group submission. When they do, every member above
                  flips to acknowledged.
                </p>
              ) : null}
            </Card>
          ) : null}
        </div>

        <aside>
          <Card className="rise p-6">
            {isSubmitted ? (
              <div className="flex items-start gap-4" aria-live="polite">
                <SuccessCheck size={52} />
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-ink">Submission acknowledged</h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {assignment.submittedByName || 'Your group'} confirmed
                    {isGroup && group ? ` on behalf of ${group.name}` : ''} on{' '}
                    {formatWhen(assignment.submittedAt)}.
                    {isGroup && group ? ` It counts for all ${group.memberCount} members.` : ''}
                  </p>
                </div>
              </div>
            ) : (
              <h2 className="text-lg font-semibold text-ink">Submit &amp; acknowledge</h2>
            )}

            <ol className="mt-6 space-y-6">
              <li className="flex gap-3.5">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand-dark">
                  1
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">Upload your work</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted">
                    Add your file to the OneDrive folder linked in the assignment brief.
                  </p>
                </div>
              </li>

              <li className="flex gap-3.5">
                <span
                  className={cn(
                    'grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-semibold',
                    isSubmitted ? 'bg-success-soft text-success' : 'bg-amber-soft text-amber'
                  )}
                >
                  {isSubmitted ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> : '2'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">Acknowledge submission</p>

                  {isSubmitted ? (
                    <p className="mt-0.5 text-sm leading-relaxed text-muted">
                      Done — this can no longer be changed.
                    </p>
                  ) : null}

                  {!isSubmitted && assignment.blockedReason === 'no_group' ? (
                    <Alert tone="amber" title="You need a group first" className="mt-2">
                      <p>
                        This is a group assignment. Create or join a group for {assignment.courseCode} to
                        acknowledge it.
                      </p>
                      <Button
                        as={Link}
                        to={`/courses/${assignment.courseId}`}
                        variant="secondary"
                        size="sm"
                        className="mt-2.5"
                      >
                        Go to course
                      </Button>
                    </Alert>
                  ) : null}

                  {!isSubmitted && assignment.blockedReason === 'not_leader' ? (
                    <Alert tone="info" title="Only the group leader can acknowledge" className="mt-2">
                      <p>
                        {group?.leaderName} is the leader of {group?.name}. Once they confirm, the submission is
                        reflected for every member — including you.
                      </p>
                    </Alert>
                  ) : null}

                  {!isSubmitted && assignment.canAcknowledge ? (
                    <>
                      <p className="mt-0.5 text-sm leading-relaxed text-muted">
                        {isGroup
                          ? `As the leader of ${group.name}, acknowledging marks this submitted for all ${group.memberCount} members. This step is final.`
                          : 'Uploaded your file? Acknowledge it so your professor knows you are done. This step is final.'}
                      </p>

                      {step === 'idle' ? (
                        <Button icon={Check} className="mt-3" onClick={() => setStep('confirm')}>
                          Yes, I&apos;ve submitted
                        </Button>
                      ) : (
                        <div className="mt-3 rounded-2xl border border-amber/30 bg-amber-soft/70 p-4">
                          <p className="text-sm font-semibold text-ink">Just to confirm</p>
                          <p className="mt-0.5 text-sm leading-relaxed text-muted">
                            {isGroup
                              ? `This marks ${group.name} as submitted for ${group.members.map((member) => member.name).join(', ')}.`
                              : 'This is final and cannot be undone.'}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button size="sm" loading={acknowledging} onClick={acknowledge}>
                              Confirm acknowledgment
                            </Button>
                            <Button size="sm" variant="secondary" onClick={() => setStep('idle')} disabled={acknowledging}>
                              Cancel
                            </Button>
                          </div>
                        </div>
                      )}
                    </>
                  ) : null}

                  {actionError ? (
                    <Alert tone="danger" className="mt-3">
                      {actionError}
                    </Alert>
                  ) : null}
                </div>
              </li>
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  )
}
