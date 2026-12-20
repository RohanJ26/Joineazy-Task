import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api'
import { formatWhen, isPastDue } from '../../format'
import { Alert, Button, Field, Loading, PageTitle, Panel, ProgressBar, StatusPill, controlClass } from '../../components/ui'

export function GroupPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [group, setGroup] = useState(null)
  const [error, setError] = useState('')
  const [lookupMode, setLookupMode] = useState('email')
  const [lookup, setLookup] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    setGroup(await api(`/api/groups/${id}`))
  }

  useEffect(() => {
    setGroup(null)
    load().catch((err) => setError(err.message))
  }, [id])

  async function mutate(path, method, body) {
    setBusy(true)
    setError('')
    try {
      await api(path, { method, body })
      setLookup('')
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function lookupBody() {
    return lookupMode === 'email' ? { email: lookup } : { studentId: lookup }
  }

  if (error && !group) return <Alert>{error}</Alert>
  if (!group) return <Loading />

  return (
    <div>
      <PageTitle
        title={group.name}
        lede={group.isOwner ? 'You own this group. Add someone now, or invite them and wait for a reply.' : `Owned by ${group.creatorName}.`}
        action={
          group.isOwner ? (
            <Button
              variant="danger"
              onClick={async () => {
                if (!window.confirm(`Delete ${group.name}? Its assignments and confirmations will be removed.`)) return
                try {
                  await api(`/api/groups/${group.id}`, { method: 'DELETE' })
                  navigate('/')
                } catch (err) {
                  setError(err.message)
                }
              }}
            >
              Delete group
            </Button>
          ) : (
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  await api(`/api/groups/${group.id}/leave`, { method: 'POST' })
                  navigate('/')
                } catch (err) {
                  setError(err.message)
                }
              }}
            >
              Leave group
            </Button>
          )
        }
      />
      <Alert>{error}</Alert>
      <div className="mt-4 mb-6 max-w-md">
        <ProgressBar confirmed={group.progress.confirmed} total={group.progress.total} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-6">
          <Panel>
            <h2 className="font-serif text-2xl">Members</h2>
            <ul className="mt-3 divide-y divide-line">
              {group.members.map((member) => (
                <li key={member.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium">
                      {member.name} {member.isOwner ? <span className="text-sm font-normal text-muted">Owner</span> : null}
                    </p>
                    <p className="text-sm text-muted">
                      {member.studentId} · {member.email}
                    </p>
                  </div>
                  {group.isOwner && !member.isOwner ? (
                    <Button variant="ghost" disabled={busy} onClick={() => mutate(`/api/groups/${group.id}/members/${member.id}`, 'DELETE')}>
                      Remove
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </Panel>

          {group.isOwner ? (
            <Panel>
              <h2 className="font-serif text-2xl">Add or invite</h2>
              <form
                className="mt-4 space-y-3"
                onSubmit={(event) => {
                  event.preventDefault()
                }}
              >
                <div className="flex gap-4 text-sm">
                  <label className="flex items-center gap-2">
                    <input type="radio" checked={lookupMode === 'email'} onChange={() => setLookupMode('email')} />
                    Email
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="radio" checked={lookupMode === 'studentId'} onChange={() => setLookupMode('studentId')} />
                    Student ID
                  </label>
                </div>
                <Field label={lookupMode === 'email' ? 'Email' : 'Student ID'}>
                  <input className={controlClass} value={lookup} onChange={(event) => setLookup(event.target.value)} required />
                </Field>
                <div className="flex gap-2">
                  <Button disabled={busy} onClick={() => mutate(`/api/groups/${group.id}/members`, 'POST', lookupBody())}>
                    Add now
                  </Button>
                  <Button variant="secondary" disabled={busy} onClick={() => mutate(`/api/groups/${group.id}/invites`, 'POST', lookupBody())}>
                    Send invite
                  </Button>
                </div>
              </form>
              <h3 className="mt-6 text-sm font-medium">Pending invites</h3>
              <ul className="mt-2 divide-y divide-line">
                {group.pendingInvites.length === 0 ? <li className="py-2 text-sm text-muted">None right now.</li> : null}
                {group.pendingInvites.map((invite) => (
                  <li key={invite.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span>
                      {invite.student.name} · {invite.student.studentId}
                    </span>
                    <Button variant="ghost" disabled={busy} onClick={() => mutate(`/api/invites/${invite.id}`, 'DELETE')}>
                      Cancel
                    </Button>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>

        <Panel>
          <h2 className="font-serif text-2xl">Assignments for this group</h2>
          <ul className="mt-3 divide-y divide-line">
            {group.assignments.length === 0 ? (
              <li className="py-3 text-sm text-muted">The teacher has not shared an assignment with this group yet.</li>
            ) : null}
            {group.assignments.map((assignment) => (
              <li key={assignment.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <Link to={`/assignments/${assignment.id}`} className="font-medium hover:underline">
                    {assignment.title}
                  </Link>
                  <p className="text-sm text-muted">Due {formatWhen(assignment.dueAt)}</p>
                </div>
                <StatusPill confirmed={assignment.confirmed} pastDue={isPastDue(assignment.dueAt, assignment.confirmed)} />
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  )
}
