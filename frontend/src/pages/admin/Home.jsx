import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { formatWhen } from '../../format'
import { Loading, PageTitle, Panel, ProgressBar } from '../../components/ui'

export function AdminHome() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/api/admin/home')
      .then(setData)
      .catch((err) => setError(err.message))
  }, [])

  if (error) return <p className="text-sm text-clay">{error}</p>
  if (!data) return <Loading />

  const stats = [
    ['Students', data.counts.students],
    ['Groups', data.counts.groups],
    ['Assignments', data.counts.assignments],
    ['Students with no group', data.counts.studentsWithoutGroup],
  ]

  return (
    <div>
      <PageTitle
        title="Class progress"
        lede="Group assignments count once for the whole group. Assignments shared with every student count once per student."
        action={
          <Link to="/admin/assignments/new" className="rounded-lg bg-moss px-3.5 py-2 text-sm font-medium text-white">
            New assignment
          </Link>
        }
      />
      <dl className="mb-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className="bg-card px-4 py-4">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 font-serif text-3xl">{value}</dd>
          </div>
        ))}
      </dl>
      <Panel>
        <h2 className="font-serif text-2xl">Assignments</h2>
        <ul className="mt-4 space-y-5">
          {data.assignments.length === 0 ? <li className="text-sm text-muted">No assignments yet.</li> : null}
          {data.assignments.map((assignment) => (
            <li key={assignment.id}>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <Link to={`/admin/assignments/${assignment.id}`} className="font-medium hover:underline">
                  {assignment.title}
                </Link>
                <span className="text-sm text-muted">
                  {assignment.audience === 'group' ? assignment.groupName : 'All students'} · Due {formatWhen(assignment.dueAt)}
                </span>
              </div>
              <ProgressBar
                confirmed={assignment.progress.confirmed}
                total={assignment.progress.total}
                caption={
                  assignment.audience === 'group'
                    ? assignment.progress.confirmed
                      ? 'Group confirmed'
                      : 'Waiting on the group'
                    : `${assignment.progress.confirmed} of ${assignment.progress.total} students confirmed`
                }
              />
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}
