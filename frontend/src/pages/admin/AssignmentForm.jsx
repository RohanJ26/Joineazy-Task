import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api'
import { toLocalInput } from '../../format'
import { Alert, Button, Field, Loading, PageTitle, controlClass } from '../../components/ui'

const empty = {
  title: '',
  description: '',
  dueAt: '',
  oneDriveUrl: '',
  audience: 'all_students',
  groupId: '',
}

export function AssignmentForm() {
  const { id } = useParams()
  const editing = Boolean(id)
  const navigate = useNavigate()
  const [form, setForm] = useState(empty)
  const [groups, setGroups] = useState([])
  const [lockedAudience, setLockedAudience] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [ready, setReady] = useState(!editing)

  useEffect(() => {
    api('/api/admin/groups')
      .then((data) => setGroups(data.groups))
      .catch((err) => setError(err.message))
    if (!editing) return
    api(`/api/assignments/${id}`)
      .then((data) => {
        const assignment = data.assignment
        setForm({
          title: assignment.title,
          description: assignment.description,
          dueAt: toLocalInput(assignment.dueAt),
          oneDriveUrl: assignment.oneDriveUrl,
          audience: assignment.audience,
          groupId: assignment.groupId || '',
        })
        setLockedAudience(assignment.audience === 'group' ? assignment.groupName : 'every student')
        setReady(true)
      })
      .catch((err) => setError(err.message))
  }, [editing, id])

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setPending(true)
    setError('')
    const shared = {
      title: form.title,
      description: form.description,
      dueAt: new Date(form.dueAt).toISOString(),
      oneDriveUrl: form.oneDriveUrl,
    }
    try {
      if (editing) {
        await api(`/api/assignments/${id}`, { method: 'PATCH', body: shared })
        navigate(`/admin/assignments/${id}`)
      } else {
        const body =
          form.audience === 'group' ? { ...shared, audience: 'group', groupId: form.groupId } : { ...shared, audience: 'all_students' }
        const created = await api('/api/assignments', { method: 'POST', body })
        navigate(`/admin/assignments/${created.id}`)
      }
    } catch (err) {
      setError(err.message)
      setPending(false)
    }
  }

  if (!ready) return <Loading />

  return (
    <div className="max-w-2xl">
      <PageTitle
        title={editing ? 'Edit assignment' : 'Share an assignment'}
        lede={editing ? `Shared with ${lockedAudience}. The audience stays as it was when you created it.` : 'Share it with one group, or with every student.'}
      />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Title">
          <input className={controlClass} name="title" value={form.title} onChange={update} required minLength={3} />
        </Field>
        <Field label="Description">
          <textarea className={`${controlClass} min-h-28`} name="description" value={form.description} onChange={update} />
        </Field>
        <Field label="Due date">
          <input className={controlClass} type="datetime-local" name="dueAt" value={form.dueAt} onChange={update} required />
        </Field>
        <Field label="OneDrive link">
          <input className={controlClass} type="url" name="oneDriveUrl" value={form.oneDriveUrl} onChange={update} required placeholder="https://" />
        </Field>
        {editing ? null : (
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-medium">Share with</legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="audience" value="all_students" checked={form.audience === 'all_students'} onChange={update} />
              All students
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="audience"
                value="group"
                checked={form.audience === 'group'}
                onChange={update}
                disabled={groups.length === 0}
              />
              A specific group
            </label>
            {form.audience === 'group' ? (
              <select className={controlClass} name="groupId" value={form.groupId} onChange={update} required>
                <option value="">Choose a group</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            ) : null}
            {groups.length === 0 ? <p className="text-sm text-muted">Students need to create a group before you can share with one.</p> : null}
          </fieldset>
        )}
        <Alert>{error}</Alert>
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : editing ? 'Save changes' : 'Share assignment'}
        </Button>
      </form>
    </div>
  )
}
