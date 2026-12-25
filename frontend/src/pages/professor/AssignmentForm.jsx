import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import useSWR, { useSWRConfig } from 'swr'
import { Check, Plus, User, Users, UsersRound } from 'lucide-react'
import { api } from '../../api'
import {
  Alert,
  BackLink,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
  cn,
  useToast,
} from '../../components/ui'
import { toLocalInput } from '../../format'

const EMPTY = {
  courseId: '',
  title: '',
  description: '',
  dueLocal: '',
  oneDriveUrl: '',
  submissionType: 'individual',
  groupTargeting: 'all',
  groupIds: [],
}

const TYPE_OPTIONS = [
  {
    value: 'individual',
    title: 'Individual',
    description: 'Every enrolled student acknowledges their own submission.',
    icon: User,
  },
  {
    value: 'group',
    title: 'Group',
    description: 'One submission per group. Only the leader acknowledges it, and it counts for every member.',
    icon: Users,
  },
]

const TARGET_OPTIONS = [
  {
    value: 'all',
    title: 'All groups',
    description: 'Every group in the course, including groups formed later.',
    icon: UsersRound,
  },
  {
    value: 'selected',
    title: 'Specific groups',
    description: 'Only the groups you pick can see and acknowledge it.',
    icon: Users,
  },
]

function validate(values) {
  const errors = {}
  if (!values.courseId) errors.courseId = 'Choose a course'
  if (!values.title.trim()) errors.title = 'Enter a title'
  else if (values.title.trim().length < 3) errors.title = 'Title must be at least 3 characters'
  if (!values.dueLocal) errors.dueLocal = 'Choose a due date and time'
  else if (Number.isNaN(new Date(values.dueLocal).getTime())) errors.dueLocal = 'Enter a valid date and time'
  if (!values.oneDriveUrl.trim()) errors.oneDriveUrl = 'Paste the OneDrive link'
  else {
    try {
      const url = new URL(values.oneDriveUrl.trim())
      if (url.protocol !== 'https:') errors.oneDriveUrl = 'The link must start with https://'
    } catch {
      errors.oneDriveUrl = 'Enter a valid link'
    }
  }
  if (values.submissionType === 'group' && values.groupTargeting === 'selected' && values.groupIds.length === 0) {
    errors.groupIds = 'Choose at least one group'
  }
  return errors
}

export function AssignmentForm() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const presetCourseId = searchParams.get('courseId') || ''
  const navigate = useNavigate()
  const { toast } = useToast()
  const { mutate: globalMutate } = useSWRConfig()
  const isEdit = Boolean(id)

  const coursesSwr = useSWR('/api/courses')
  const editSwr = useSWR(isEdit ? `/api/assignments/${id}` : null)
  const courses = coursesSwr.data?.courses || []
  const existing = editSwr.data?.assignment

  const [values, setValues] = useState({ ...EMPTY, courseId: presetCourseId })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const prefilled = useRef(false)

  const courseGroupsSwr = useSWR(
    values.submissionType === 'group' && values.courseId ? `/api/courses/${values.courseId}/groups` : null
  )
  const courseGroups = courseGroupsSwr.data?.groups || []

  useEffect(() => {
    if (prefilled.current) return
    if (isEdit && existing) {
      setValues({
        courseId: existing.courseId,
        title: existing.title,
        description: existing.description || '',
        dueLocal: toLocalInput(existing.dueAt),
        oneDriveUrl: existing.oneDriveUrl,
        submissionType: existing.submissionType,
        groupTargeting: existing.groupTargeting === 'selected' ? 'selected' : 'all',
        groupIds: existing.groupIds || [],
      })
      prefilled.current = true
    } else if (!isEdit && presetCourseId) {
      prefilled.current = true
    }
  }, [isEdit, existing, presetCourseId])

  function update(field) {
    return (event) => {
      const value = event.target.value
      setValues((current) => ({ ...current, [field]: value }))
      if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }))
    }
  }

  function changeCourse(event) {
    const courseId = event.target.value
    setValues((current) => ({ ...current, courseId, groupIds: [] }))
    setErrors((current) => ({ ...current, courseId: undefined, groupIds: undefined }))
  }

  function toggleGroup(groupId) {
    setValues((current) => ({
      ...current,
      groupIds: current.groupIds.includes(groupId)
        ? current.groupIds.filter((item) => item !== groupId)
        : [...current.groupIds, groupId],
    }))
    if (errors.groupIds) setErrors((current) => ({ ...current, groupIds: undefined }))
  }

  function blur(field) {
    return () => {
      const next = validate(values)
      if (next[field]) setErrors((current) => ({ ...current, [field]: next[field] }))
    }
  }

  async function submit(event) {
    event.preventDefault()
    const next = validate(values)
    setErrors(next)
    setFormError('')
    if (Object.keys(next).length > 0) return

    setSubmitting(true)
    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      dueAt: new Date(values.dueLocal).toISOString(),
      oneDriveUrl: values.oneDriveUrl.trim(),
      submissionType: values.submissionType,
      groupTargeting: values.submissionType === 'group' ? values.groupTargeting : 'all',
      groupIds:
        values.submissionType === 'group' && values.groupTargeting === 'selected' ? values.groupIds : [],
    }

    try {
      if (isEdit) {
        await api(`/api/assignments/${id}`, { method: 'PATCH', body: payload })
        const courseId = existing?.courseId || values.courseId
        await Promise.all([
          globalMutate(`/api/assignments/${id}`),
          globalMutate('/api/assignments'),
          globalMutate(`/api/courses/${courseId}`),
          globalMutate(`/api/courses/${courseId}/assignments`),
          globalMutate('/api/dashboard/professor'),
        ])
        toast({ title: 'Changes saved' })
        navigate(`/admin/assignments/${id}`)
      } else {
        const result = await api('/api/assignments', { method: 'POST', body: { ...payload, courseId: values.courseId } })
        await Promise.all([
          globalMutate('/api/assignments'),
          globalMutate(`/api/courses/${values.courseId}`),
          globalMutate(`/api/courses/${values.courseId}/assignments`),
          globalMutate('/api/dashboard/professor'),
        ])
        toast({ title: 'Assignment posted', description: 'Students can see it on their dashboard now.' })
        navigate(`/admin/assignments/${result.id}`)
      }
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  const backTo = isEdit ? `/admin/assignments/${id}` : presetCourseId ? `/admin/courses/${presetCourseId}` : '/admin'
  const lockedType = isEdit && existing?.hasSubmissions
  const selectedCourse = courses.find((course) => course.id === values.courseId)

  if (isEdit && editSwr.error) {
    return (
      <div>
        <BackLink to="/admin/assignments">Back to assignments</BackLink>
        <Alert tone="danger" title="We could not open this assignment">
          {editSwr.error.message}
        </Alert>
      </div>
    )
  }

  if (isEdit && !existing) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-[520px] w-full rounded-2xl" />
      </div>
    )
  }

  if (!isEdit && coursesSwr.data && courses.length === 0) {
    return (
      <div className="mx-auto max-w-3xl">
        <BackLink to="/admin">Back to dashboard</BackLink>
        <EmptyState
          icon={Plus}
          title="Create a course first"
          action={
            <Button as={Link} to="/admin/courses/new" icon={Plus}>
              New course
            </Button>
          }
        >
          Assignments live inside a course. Create one, enroll students and then post the assignment.
        </EmptyState>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink to={backTo}>Back</BackLink>
      <PageHeader
        eyebrow="Professor"
        title={isEdit ? 'Edit assignment' : 'New assignment'}
        description={
          isEdit
            ? 'Update the details students see. Deadlines and links can change at any time.'
            : 'Post work for a course. Students see it immediately, and group work is acknowledged once by the leader.'
        }
      />

      <Card className="p-6 sm:p-7">
        <form onSubmit={submit} noValidate className="space-y-5">
          {formError ? <Alert tone="danger">{formError}</Alert> : null}

          <Field label="Course" htmlFor="courseId" error={errors.courseId}>
            <Select
              id="courseId"
              value={values.courseId}
              onChange={changeCourse}
              onBlur={blur('courseId')}
              disabled={isEdit}
              invalid={Boolean(errors.courseId)}
              aria-describedby={errors.courseId ? 'courseId-error' : undefined}
            >
              <option value="">Choose a course…</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} — {course.title}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Title" htmlFor="title" error={errors.title}>
            <Input
              id="title"
              value={values.title}
              onChange={update('title')}
              onBlur={blur('title')}
              placeholder="e.g. Lab report 3 — Trees"
              maxLength={140}
              invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? 'title-error' : undefined}
            />
          </Field>

          <Field
            label="Description"
            htmlFor="description"
            hint="Optional — shown on the student assignment page."
          >
            <Textarea
              id="description"
              value={values.description}
              onChange={update('description')}
              placeholder="What should students do, and what should they upload?"
              rows={5}
              maxLength={5000}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Due date & time" htmlFor="dueLocal" error={errors.dueLocal} hint="Your local time.">
              <Input
                id="dueLocal"
                type="datetime-local"
                value={values.dueLocal}
                onChange={update('dueLocal')}
                onBlur={blur('dueLocal')}
                invalid={Boolean(errors.dueLocal)}
                aria-describedby={errors.dueLocal ? 'dueLocal-error' : 'dueLocal-hint'}
              />
            </Field>

            <Field label="OneDrive link" htmlFor="oneDriveUrl" error={errors.oneDriveUrl}>
              <Input
                id="oneDriveUrl"
                type="url"
                inputMode="url"
                value={values.oneDriveUrl}
                onChange={update('oneDriveUrl')}
                onBlur={blur('oneDriveUrl')}
                placeholder="https://onedrive.live.com/…"
                invalid={Boolean(errors.oneDriveUrl)}
                aria-describedby={errors.oneDriveUrl ? 'oneDriveUrl-error' : undefined}
              />
            </Field>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink">Submission type</legend>
            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Submission type">
              {TYPE_OPTIONS.map((option) => {
                const Icon = option.icon
                const selected = values.submissionType === option.value
                return (
                  <label
                    key={option.value}
                    className={cn(
                      'relative flex cursor-pointer gap-3 rounded-2xl border p-4 transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand has-[:focus-visible]:ring-offset-2',
                      selected
                        ? 'border-brand bg-brand-soft/60 ring-4 ring-brand/10'
                        : 'border-line-strong bg-surface hover:border-brand/40',
                      lockedType && 'cursor-not-allowed opacity-60'
                    )}
                  >
                    <input
                      type="radio"
                      name="submissionType"
                      value={option.value}
                      checked={selected}
                      disabled={lockedType}
                      onChange={() => setValues((current) => ({ ...current, submissionType: option.value }))}
                      className="sr-only"
                    />
                    <span
                      className={cn(
                        'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
                        selected ? 'bg-brand text-white' : 'bg-canvas text-muted'
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                        {option.title}
                        {selected ? <Check className="h-4 w-4 text-brand" aria-hidden="true" /> : null}
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-muted">{option.description}</span>
                    </span>
                  </label>
                )
              })}
            </div>
            {lockedType ? (
              <Alert tone="info" className="mt-3">
                The submission type is locked because at least one submission has already been acknowledged.
              </Alert>
            ) : null}
          </fieldset>

          {values.submissionType === 'group' ? (
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-ink">Assign to</legend>
              <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Assign to">
                {TARGET_OPTIONS.map((option) => {
                  const Icon = option.icon
                  const selected = values.groupTargeting === option.value
                  return (
                    <label
                      key={option.value}
                      className={cn(
                        'relative flex cursor-pointer gap-3 rounded-2xl border p-4 transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand has-[:focus-visible]:ring-offset-2',
                        selected
                          ? 'border-brand bg-brand-soft/60 ring-4 ring-brand/10'
                          : 'border-line-strong bg-surface hover:border-brand/40',
                        lockedType && 'cursor-not-allowed opacity-60'
                      )}
                    >
                      <input
                        type="radio"
                        name="groupTargeting"
                        value={option.value}
                        checked={selected}
                        disabled={lockedType}
                        onChange={() => {
                          setValues((current) => ({ ...current, groupTargeting: option.value }))
                          if (errors.groupIds) setErrors((current) => ({ ...current, groupIds: undefined }))
                        }}
                        className="sr-only"
                      />
                      <span
                        className={cn(
                          'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
                          selected ? 'bg-brand text-white' : 'bg-canvas text-muted'
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                          {option.title}
                          {selected ? <Check className="h-4 w-4 text-brand" aria-hidden="true" /> : null}
                        </span>
                        <span className="mt-1 block text-sm leading-relaxed text-muted">{option.description}</span>
                      </span>
                    </label>
                  )
                })}
              </div>

              {values.groupTargeting === 'selected' ? (
                <div className="mt-3 rounded-2xl border border-line bg-canvas p-4">
                  {!values.courseId ? (
                    <p className="text-sm text-muted">Choose a course first to see its groups.</p>
                  ) : courseGroupsSwr.error ? (
                    <Alert tone="danger">We could not load the groups in this course. {courseGroupsSwr.error.message}</Alert>
                  ) : !courseGroupsSwr.data ? (
                    <div className="space-y-2" aria-hidden="true">
                      <Skeleton className="h-12 w-full rounded-xl" />
                      <Skeleton className="h-12 w-full rounded-xl" />
                    </div>
                  ) : courseGroups.length === 0 ? (
                    <p className="text-sm leading-relaxed text-muted">
                      No groups have formed in {selectedCourse?.code || 'this course'} yet. Students create their own
                      groups on the course page — once they do, they will show up here. Choose{' '}
                      <span className="font-medium text-ink">All groups</span> to give it to whatever groups exist
                      later.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {courseGroups.map((group) => {
                        const checked = values.groupIds.includes(group.id)
                        return (
                          <li key={group.id}>
                            <label
                              className={cn(
                                'flex cursor-pointer items-center gap-3 rounded-xl border bg-surface px-3 py-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand',
                                checked ? 'border-brand' : 'border-line hover:border-brand/40',
                                lockedType && 'cursor-not-allowed opacity-60'
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={lockedType}
                                onChange={() => toggleGroup(group.id)}
                                className="h-4 w-4 shrink-0 accent-brand"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-ink">{group.name}</span>
                                <span className="block truncate text-xs text-muted">
                                  Led by {group.leaderName} · {group.memberCount}{' '}
                                  {group.memberCount === 1 ? 'member' : 'members'}
                                </span>
                              </span>
                            </label>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                  {errors.groupIds ? (
                    <p id="groupIds-error" className="mt-2 text-sm text-danger">
                      {errors.groupIds}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {lockedType ? (
                <Alert tone="info" className="mt-3">
                  Who this assignment is for is locked because at least one submission has already been acknowledged.
                </Alert>
              ) : null}
            </fieldset>
          ) : null}

          <div className="flex flex-col-reverse gap-2.5 border-t border-line pt-5 sm:flex-row sm:justify-end">
            <Button as={Link} to={backTo} variant="secondary">
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {submitting
                ? isEdit
                  ? 'Saving…'
                  : 'Posting…'
                : isEdit
                  ? 'Save changes'
                  : 'Post assignment'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
