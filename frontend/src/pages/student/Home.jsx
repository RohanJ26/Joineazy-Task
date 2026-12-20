import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { countLabel, formatWhen, isPastDue } from '../../format'
import { Alert, Button, Field, Loading, PageTitle, Panel, ProgressBar, StatusPill, controlClass } from '../../components/ui'

export function StudentHome() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)

  async function load() {
    setData(await api('/api/student/home'))
  }

  useEffect(() => {
    load().catch((err) => setError(err.message))
  }, [])

  async function createGroup(event) {
    event.preventDefault()
    setCreating(true)
    setError('')
    try {
      await api('/api/groups', { method: 'POST', body: { name } })
      setName('')
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setCreating(false)
    }
  }

  async function respond(id, action) {
    setError('')
    try {
      await api(`/api/invites/${id}/${action}`, { method: 'POST' })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  if (error && !data) return <Alert>{error}</Alert>
  if (!data) return <Loading />

  return (
    <div>
      <PageTitle
        title="Your work"
        lede="Assignments shared with every student sit here. Group work lives inside each group you have joined."
      />
      <Alert>{error}</Alert>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
        <div className="space-y-6">
          <Panel>
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h2 className="font-serif text-2xl">For every student</h2>
            </div>
            <ProgressBar confirmed={data.personal.confirmed} total={data.personal.total} />
            <ul className="mt-4 divide-y divide-line">
              {data.assignments.length === 0 ? <li className="py-3 text-sm text-muted">No individual assignments yet.</li> : null}
              {data.assignments.map((assignment) => (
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

          <Panel>
            <h2 className="font-serif text-2xl">Invites</h2>
            <ul className="mt-3 divide-y divide-line">
              {data.invites.length === 0 ? <li className="py-3 text-sm text-muted">No pending invites.</li> : null}
              {data.invites.map((invite) => (
                <li key={invite.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium">{invite.groupName}</p>
                    <p className="text-sm text-muted">{invite.inviterName} invited you</p>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={() => respond(invite.id, 'accept')}>Accept</Button>
                    <Button variant="secondary" onClick={() => respond(invite.id, 'decline')}>
                      Decline
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel>
            <h2 className="font-serif text-2xl">Your groups</h2>
            <ul className="mt-3 space-y-3">
              {data.groups.length === 0 ? <li className="text-sm text-muted">You have not joined a group yet.</li> : null}
              {data.groups.map((group) => (
                <li key={group.id} className="rounded-xl border border-line p-3">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <Link to={`/groups/${group.id}`} className="font-medium hover:underline">
                        {group.name}
                      </Link>
                      <p className="text-sm text-muted">
                        {group.isOwner ? 'You own this group' : `Owned by ${group.creatorName}`} · {countLabel(group.memberCount, 'member', 'members')}
                      </p>
                    </div>
                  </div>
                  <ProgressBar confirmed={group.progress.confirmed} total={group.progress.total} />
                </li>
              ))}
            </ul>
          </Panel>

          <Panel>
            <h2 className="font-serif text-2xl">Form a group</h2>
            <form onSubmit={createGroup} className="mt-4 space-y-3">
              <Field label="Group name">
                <input className={controlClass} value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={60} />
              </Field>
              <Button type="submit" disabled={creating}>
                {creating ? 'Creating…' : 'Create group'}
              </Button>
            </form>
          </Panel>
        </div>
      </div>
    </div>
  )
}
