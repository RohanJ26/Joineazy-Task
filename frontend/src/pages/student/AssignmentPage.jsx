import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { formatWhen, isPastDue } from '../../format'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { Alert, Button, Loading, PageTitle, Panel, StatusPill } from '../../components/ui'

export function AssignmentPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const [payload, setPayload] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)

  async function load() {
    setPayload(await api(`/api/assignments/${id}`))
  }

  useEffect(() => {
    setPayload(null)
    load().catch((err) => setError(err.message))
  }, [id])

  if (error && !payload) return <Alert>{error}</Alert>
  if (!payload) return <Loading />

  const assignment = payload.assignment
  const subject = assignment.audience === 'group' ? assignment.groupName : 'you'
  const back = user.role === 'admin' ? '/admin' : assignment.audience === 'group' ? `/groups/${assignment.groupId}` : '/'

  return (
    <div>
      <p className="mb-3 text-sm">
        <Link to={back} className="text-muted hover:text-ink">
          Back
        </Link>
      </p>
      <PageTitle
        title={assignment.title}
        lede={assignment.audience === 'group' ? `Shared with ${assignment.groupName}` : 'Shared with every student'}
        action={
          <div className="flex items-center gap-2">
            {user.role === 'student' || assignment.audience === 'group' ? (
              <StatusPill confirmed={assignment.confirmed} pastDue={isPastDue(assignment.dueAt, assignment.confirmed)} />
            ) : (
              <span className="text-sm text-muted">
                {payload.progress.confirmed} of {payload.progress.total} students
              </span>
            )}
            {user.role === 'admin' ? (
              <Link to={`/admin/assignments/${assignment.id}/edit`} className="rounded-lg border border-line bg-card px-3.5 py-2 text-sm font-medium">
                Edit
              </Link>
            ) : null}
          </div>
        }
      />
      <Alert>{error}</Alert>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Panel>
          <p className="text-sm text-muted">Due {formatWhen(assignment.dueAt)}</p>
          {assignment.description ? <p className="mt-4 whitespace-pre-wrap leading-7">{assignment.description}</p> : null}
          <a
            className="mt-6 inline-flex rounded-lg bg-moss px-3.5 py-2 text-sm font-medium text-white"
            href={assignment.oneDriveUrl}
            target="_blank"
            rel="noreferrer"
          >
            Open OneDrive folder
          </a>
          {user.role === 'student' ? (
            <div className="mt-6 border-t border-line pt-5">
              {assignment.confirmed ? (
                <p className="text-sm">
                  Confirmed by {assignment.confirmedByName} on {formatWhen(assignment.confirmedAt)}.
                </p>
              ) : (
                <Button onClick={() => setOpen(true)}>Mark as submitted</Button>
              )}
            </div>
          ) : null}
          {user.role === 'admin' && assignment.audience === 'group' ? (
            <p className="mt-6 border-t border-line pt-5 text-sm">
              {assignment.confirmed
                ? `Confirmed by ${assignment.confirmedByName} on ${formatWhen(assignment.confirmedAt)}.`
                : 'This group has not confirmed yet.'}
            </p>
          ) : null}
        </Panel>

        {user.role === 'admin' && assignment.audience === 'group' ? (
          <PeopleTable
            title="Group members"
            rows={payload.members}
            renderStatus={(person) => (person.confirmed ? 'Submitted with the group' : 'Waiting on the group')}
          />
        ) : null}
        {user.role === 'admin' && assignment.audience === 'all_students' ? (
          <PeopleTable
            title={`${payload.progress.confirmed} of ${payload.progress.total} students`}
            rows={payload.students}
            renderStatus={(person) => (person.confirmed ? `Confirmed ${formatWhen(person.confirmedAt)}` : 'Pending')}
          />
        ) : null}
      </div>

      {open ? (
        <ConfirmDialog
          title={assignment.title}
          subject={subject}
          onClose={() => setOpen(false)}
          onConfirm={async () => {
            await api(`/api/assignments/${assignment.id}/confirm`, {
              method: 'POST',
              body: { acknowledged: true },
            })
            await load()
          }}
        />
      ) : null}
    </div>
  )
}

function PeopleTable({ title, rows, renderStatus }) {
  return (
    <Panel>
      <h2 className="font-serif text-2xl">{title}</h2>
      <ul className="mt-3 divide-y divide-line">
        {rows.map((person) => (
          <li key={person.id} className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="font-medium">
                {person.name} {person.isOwner ? <span className="text-sm font-normal text-muted">Owner</span> : null}
              </p>
              <p className="text-sm text-muted">
                {person.studentId} · {person.email}
              </p>
            </div>
            <span className="text-sm text-muted">{renderStatus(person)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
