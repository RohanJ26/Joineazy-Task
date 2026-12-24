import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import useSWR from 'swr'
import {
  ArrowRight,
  Crown,
  LogOut,
  Pencil,
  Send,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react'
import { api } from '../api'
import {
  Alert,
  Avatar,
  BackLink,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  ProgressRing,
  Skeleton,
  StatusBadge,
  cn,
  useToast,
} from '../components/ui'
import { dueLabel, formatWhen } from '../format'

export function GroupPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { data, error, isLoading, mutate } = useSWR(`/api/groups/${id}`)

  const [classmate, setClassmate] = useState('')
  const [lookupError, setLookupError] = useState('')
  const [busyAction, setBusyAction] = useState(null)

  const [renameOpen, setRenameOpen] = useState(false)
  const [renameValue, setRenameValue] = useState('')
  const [renameError, setRenameError] = useState('')
  const [renaming, setRenaming] = useState(false)

  const [confirm, setConfirm] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)

  const group = data?.group

  if (error && !data) {
    return (
      <div>
        <BackLink to="/">Back to dashboard</BackLink>
        <Alert tone="danger" title="We could not open this group">
          {error.message}
        </Alert>
      </div>
    )
  }

  if (isLoading && !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-48 w-full rounded-3xl" />
        <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    )
  }

  const backTo = group.isProfessor ? `/admin/courses/${group.courseId}` : `/courses/${group.courseId}`
  const assignmentPath = (assignmentId) =>
    group.isProfessor ? `/admin/assignments/${assignmentId}` : `/assignments/${assignmentId}`

  async function lookup(kind) {
    const value = classmate.trim()
    if (!value) {
      setLookupError('Enter a classmate email or student ID')
      return
    }
    setBusyAction(kind)
    setLookupError('')
    try {
      const body = value.includes('@') ? { email: value } : { studentId: value }
      await api(`/api/groups/${group.id}/${kind === 'add' ? 'members' : 'invites'}`, { method: 'POST', body })
      setClassmate('')
      await mutate()
      toast({
        title: kind === 'add' ? 'Member added' : 'Invite sent',
        description:
          kind === 'add'
            ? 'They are now part of this group.'
            : 'They will see the invite on their dashboard.',
      })
    } catch (err) {
      setLookupError(err.message)
    } finally {
      setBusyAction(null)
    }
  }

  async function cancelInvite(invite) {
    setBusyAction(`invite:${invite.id}`)
    try {
      await api(`/api/groups/${group.id}/invites/${invite.id}`, { method: 'DELETE' })
      await mutate()
      toast({ title: 'Invite cancelled', description: invite.student.name })
    } catch (err) {
      toast({ tone: 'error', title: 'Could not cancel the invite', description: err.message })
    } finally {
      setBusyAction(null)
    }
  }

  async function submitRename(event) {
    event.preventDefault()
    if (renameValue.trim().length < 2) {
      setRenameError('Group name must be at least 2 characters')
      return
    }
    setRenaming(true)
    setRenameError('')
    try {
      await api(`/api/groups/${group.id}`, { method: 'PATCH', body: { name: renameValue.trim() } })
      await mutate()
      setRenameOpen(false)
      toast({ title: 'Group renamed' })
    } catch (err) {
      setRenameError(err.message)
    } finally {
      setRenaming(false)
    }
  }

  async function runConfirm() {
    if (!confirm) return
    setConfirmBusy(true)
    try {
      if (confirm.kind === 'delete-group') {
        await api(`/api/groups/${group.id}`, { method: 'DELETE' })
        toast({ title: `${group.name} deleted` })
        navigate(backTo)
      } else if (confirm.kind === 'leave-group') {
        await api(`/api/groups/${group.id}/leave`, { method: 'POST' })
        toast({ title: `You left ${group.name}` })
        navigate(backTo)
      } else if (confirm.kind === 'remove-member') {
        await api(`/api/groups/${group.id}/members/${confirm.member.id}`, { method: 'DELETE' })
        await mutate()
        toast({ title: `${confirm.member.name} removed`, description: `They can join another group in ${group.courseCode}.` })
      }
      setConfirm(null)
    } catch (err) {
      toast({ tone: 'error', title: 'That did not work', description: err.message })
      if (confirm.kind === 'remove-member') mutate()
    } finally {
      setConfirmBusy(false)
    }
  }

  const confirmCopy =
    confirm?.kind === 'delete-group'
      ? {
          title: `Delete ${group.name}?`,
          description: 'This removes the group and its pending invites. Acknowledged submissions stay with the course.',
          confirmLabel: 'Delete group',
        }
      : confirm?.kind === 'leave-group'
        ? {
            title: `Leave ${group.name}?`,
            description: 'You will leave this group. You can create or join another group in this course later.',
            confirmLabel: 'Leave group',
          }
        : confirm?.kind === 'remove-member'
          ? {
              title: `Remove ${confirm.member.name}?`,
              description: `${confirm.member.name} will no longer be part of ${group.name}. They can join another group in this course.`,
              confirmLabel: 'Remove member',
            }
          : null

  return (
    <div>
      <BackLink to={backTo}>Back to {group.courseCode}</BackLink>

      <Card className="rise p-6 sm:p-8">
        <div className="flex flex-col gap-7 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-semibold tracking-wide text-brand-dark">
                {group.courseCode}
              </span>
              <span className="text-sm text-muted">{group.courseTitle}</span>
              {group.isProfessor ? <Badge tone="neutral">Professor view</Badge> : null}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {renameOpen ? (
                <form onSubmit={submitRename} noValidate className="flex flex-wrap items-center gap-2">
                  <Input
                    aria-label="Group name"
                    value={renameValue}
                    onChange={(event) => setRenameValue(event.target.value)}
                    className="w-56"
                    invalid={Boolean(renameError)}
                    maxLength={60}
                    autoFocus
                  />
                  <Button type="submit" size="sm" loading={renaming}>
                    Save
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={renaming}
                    onClick={() => {
                      setRenameOpen(false)
                      setRenameError('')
                    }}
                  >
                    Cancel
                  </Button>
                </form>
              ) : (
                <>
                  <h1 className="text-balance text-3xl font-semibold tracking-tight text-ink">{group.name}</h1>
                  {group.isLeader ? (
                    <button
                      type="button"
                      onClick={() => {
                        setRenameValue(group.name)
                        setRenameOpen(true)
                      }}
                      className="rounded-lg p-1.5 text-muted transition-colors hover:bg-ink/5 hover:text-ink"
                      aria-label="Rename group"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </>
              )}
            </div>
            {renameError ? (
              <p className="mt-1.5 text-sm text-danger" role="alert">
                {renameError}
              </p>
            ) : null}

            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Crown className="h-4 w-4 text-brand" aria-hidden="true" />
                Led by {group.leaderName}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {group.members.length} {group.members.length === 1 ? 'member' : 'members'}
              </span>
            </p>
          </div>

          <div className="flex flex-col gap-4 lg:items-end">
            <div className="flex items-center gap-4 rounded-2xl border border-line bg-canvas px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-ink">
                  {group.progress.submitted} of {group.progress.total}
                </p>
                <p className="text-xs text-muted">group assignments acknowledged</p>
              </div>
              <ProgressRing
                value={group.progress.percent}
                size={56}
                stroke={7}
                tone={group.progress.percent === 100 ? 'success' : 'brand'}
                label={`${group.progress.percent}% of group assignments acknowledged`}
              >
                <span className="text-xs font-semibold text-ink">{group.progress.percent}%</span>
              </ProgressRing>
            </div>
            <div className="flex flex-wrap gap-2">
              {group.isLeader ? (
                <Button variant="danger" size="sm" icon={Trash2} onClick={() => setConfirm({ kind: 'delete-group' })}>
                  Delete group
                </Button>
              ) : null}
              {group.isMember && !group.isLeader ? (
                <Button variant="secondary" size="sm" icon={LogOut} onClick={() => setConfirm({ kind: 'leave-group' })}>
                  Leave group
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </Card>

      <div
        className={cn(
          'mt-6 grid gap-6',
          group.isLeader || group.isProfessor ? 'lg:grid-cols-[1.35fr_1fr]' : 'lg:max-w-3xl'
        )}
      >
        <div className="space-y-6">
          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="text-lg font-semibold text-ink">Members</h2>
              <span className="text-sm text-muted">{group.members.length}</span>
            </div>
            <ul className="divide-y divide-line">
              {group.members.map((member) => (
                <li key={member.id} className="flex items-center gap-3 px-5 py-3.5">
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
                    <p className="truncate text-xs text-muted">
                      {member.studentId} · {member.email}
                    </p>
                  </div>
                  {group.isLeader && !member.isLeader ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={UserMinus}
                      onClick={() => setConfirm({ kind: 'remove-member', member })}
                    >
                      Remove
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
            {!group.canManage ? (
              <p className="border-t border-line px-5 py-3 text-xs text-muted">
                Only the group leader {group.isMember ? 'can invite or remove members.' : 'manages this group.'}
              </p>
            ) : null}
          </Card>

          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="text-lg font-semibold text-ink">Group assignments</h2>
              <span className="text-sm text-muted">{group.assignments.length}</span>
            </div>
            {group.assignments.length === 0 ? (
              <div className="px-5 py-8">
                <EmptyState icon={Users} title="No group assignments yet" className="border-0 bg-transparent py-4">
                  When your professor posts group work for {group.courseCode}, it will appear here.
                </EmptyState>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {group.assignments.map((assignment) => (
                  <li key={assignment.id}>
                    <Link
                      to={assignmentPath(assignment.id)}
                      className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-canvas"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold text-ink transition-colors group-hover:text-brand-dark">
                          {assignment.title}
                        </p>
                        <p className="mt-0.5 text-sm text-muted">
                          {assignment.status === 'submitted'
                            ? `Acknowledged by ${assignment.submittedByName} · ${formatWhen(assignment.submittedAt)}`
                            : dueLabel(assignment.dueAt)}
                        </p>
                      </div>
                      <StatusBadge status={assignment.status} />
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-muted/60 transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {group.isLeader ? (
            <Card className="p-5">
              <h2 className="text-lg font-semibold text-ink">Grow the group</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                Invite sends a request your classmate accepts. Add directly puts them in the group right away.
                Both need the student to be enrolled in {group.courseCode}.
              </p>
              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  lookup('invite')
                }}
                noValidate
                className="mt-4 space-y-3"
              >
                {lookupError ? <Alert tone="danger">{lookupError}</Alert> : null}
                <Field label="Classmate email or student ID" htmlFor="classmate" error={undefined}>
                  <Input
                    id="classmate"
                    value={classmate}
                    onChange={(event) => {
                      setClassmate(event.target.value)
                      if (lookupError) setLookupError('')
                    }}
                    placeholder="sara@joineazy.dev or S1006"
                    autoComplete="off"
                    invalid={Boolean(lookupError)}
                  />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" icon={Send} loading={busyAction === 'invite'} disabled={busyAction === 'add'}>
                    Send invite
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    icon={UserPlus}
                    loading={busyAction === 'add'}
                    disabled={busyAction === 'invite'}
                    onClick={() => lookup('add')}
                  >
                    Add directly
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          {group.canManage ? (
            <Card className="p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-ink">Pending invites</h2>
                <span className="text-sm text-muted">{group.pendingInvites.length}</span>
              </div>
              {group.pendingInvites.length === 0 ? (
                <p className="mt-2 text-sm text-muted">No invites are waiting for a reply.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {group.pendingInvites.map((invite) => (
                    <li key={invite.id} className="flex items-center gap-3">
                      <Avatar name={invite.student.name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">{invite.student.name}</p>
                        <p className="truncate text-xs text-muted">
                          {invite.student.studentId} · {invite.student.email}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={busyAction === `invite:${invite.id}`}
                        onClick={() => cancelInvite(invite)}
                        aria-label={`Cancel invite for ${invite.student.name}`}
                      >
                        Cancel
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => (confirmBusy ? null : setConfirm(null))}
        onConfirm={runConfirm}
        title={confirmCopy?.title || ''}
        description={confirmCopy?.description}
        confirmLabel={confirmCopy?.confirmLabel}
        tone="danger"
        loading={confirmBusy}
      />
    </div>
  )
}
