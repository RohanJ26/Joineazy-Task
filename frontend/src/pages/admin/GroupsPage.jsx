import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { countLabel } from '../../format'
import { Loading, PageTitle, Panel, ProgressBar } from '../../components/ui'

export function GroupsPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/api/admin/groups')
      .then(setData)
      .catch((err) => setError(err.message))
  }, [])

  if (error) return <p className="text-sm text-clay">{error}</p>
  if (!data) return <Loading />

  return (
    <div>
      <PageTitle title="Groups" lede="Students form these themselves. A student can belong to more than one." />
      <div className="space-y-4">
        {data.groups.length === 0 ? <p className="text-sm text-muted">No groups yet.</p> : null}
        {data.groups.map((group) => (
          <Panel key={group.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl">{group.name}</h2>
                <p className="mt-1 text-sm text-muted">
                  Owned by {group.creatorName} · {countLabel(group.memberCount, 'member', 'members')} · {countLabel(group.pendingInvites, 'pending invite', 'pending invites')}
                </p>
              </div>
            </div>
            <div className="mt-4 max-w-md">
              <ProgressBar confirmed={group.progress.confirmed} total={group.progress.total} />
            </div>
            <ul className="mt-4 flex flex-wrap gap-2">
              {group.members.map((member) => (
                <li key={member.id} className="rounded-full border border-line px-3 py-1 text-sm">
                  {member.name}
                  <span className="text-muted"> {member.studentId}</span>
                  {member.isOwner ? <span className="text-muted"> · owner</span> : null}
                </li>
              ))}
            </ul>
          </Panel>
        ))}
      </div>
      <p className="mt-6 text-sm text-muted">
        Share work from <Link className="font-medium text-moss-dark" to="/admin/assignments/new">a new assignment</Link>.
      </p>
    </div>
  )
}
