import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import useSWR, { useSWRConfig } from 'swr'
import { Trash2 } from 'lucide-react'
import { api } from '../../api'
import {
  Alert,
  BackLink,
  Button,
  Card,
  ConfirmDialog,
  Field,
  Input,
  PageHeader,
  Skeleton,
  Textarea,
  useToast,
} from '../../components/ui'

const EMPTY = { code: '', title: '', term: '', description: '' }

function validate(values) {
  const errors = {}
  if (!values.code.trim()) errors.code = 'Enter a course code'
  else if (!/^[A-Za-z0-9 -]{2,12}$/.test(values.code.trim())) {
    errors.code = 'Use 2–12 letters, numbers, spaces or hyphens'
  }
  if (!values.title.trim()) errors.title = 'Enter a course title'
  else if (values.title.trim().length < 3) errors.title = 'Title must be at least 3 characters'
  if (values.term.trim().length > 60) errors.term = 'Term is too long'
  if (values.description.trim().length > 1000) errors.description = 'Description is too long'
  return errors
}

export function CourseForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { mutate: globalMutate } = useSWRConfig()
  const isEdit = Boolean(id)
  const { data, error, isLoading } = useSWR(isEdit ? `/api/courses/${id}` : null)
  const course = data?.course

  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const prefilled = useRef(false)

  useEffect(() => {
    if (isEdit && course && !prefilled.current) {
      setValues({
        code: course.code,
        title: course.title,
        term: course.term || '',
        description: course.description || '',
      })
      prefilled.current = true
    }
  }, [isEdit, course])

  function update(field) {
    return (event) => {
      const value = event.target.value
      setValues((current) => ({ ...current, [field]: value }))
      if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }))
    }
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
      code: values.code.trim(),
      title: values.title.trim(),
      term: values.term.trim(),
      description: values.description.trim(),
    }

    try {
      if (isEdit) {
        await api(`/api/courses/${id}`, { method: 'PATCH', body: payload })
        await Promise.all([
          globalMutate(`/api/courses/${id}`),
          globalMutate('/api/courses'),
          globalMutate('/api/dashboard/professor'),
        ])
        toast({ title: 'Course updated' })
        navigate(`/admin/courses/${id}`)
      } else {
        const result = await api('/api/courses', { method: 'POST', body: payload })
        await Promise.all([globalMutate('/api/courses'), globalMutate('/api/dashboard/professor')])
        toast({ title: 'Course created', description: 'Enroll students to get started.' })
        navigate(`/admin/courses/${result.id}`)
      }
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function removeCourse() {
    setDeleting(true)
    try {
      await api(`/api/courses/${id}`, { method: 'DELETE' })
      await Promise.all([globalMutate('/api/courses'), globalMutate('/api/dashboard/professor')])
      toast({ title: 'Course deleted' })
      navigate('/admin')
    } catch (err) {
      toast({ tone: 'error', title: 'Could not delete the course', description: err.message })
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  if (isEdit && error && !data) {
    return (
      <div className="mx-auto max-w-2xl">
        <BackLink to="/admin">Back to dashboard</BackLink>
        <Alert tone="danger" title="We could not open this course">
          {error.message}
        </Alert>
      </div>
    )
  }

  if (isEdit && isLoading && !data) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl">
      <BackLink to={isEdit ? `/admin/courses/${id}` : '/admin'}>
        {isEdit ? 'Back to course' : 'Back to dashboard'}
      </BackLink>
      <PageHeader
        eyebrow="Professor"
        title={isEdit ? 'Edit course' : 'New course'}
        description={
          isEdit
            ? 'Rename the course or update its description. The course code is shown to students.'
            : 'A course holds your students, their groups and the assignments they acknowledge.'
        }
      />

      <Card className="p-6 sm:p-7">
        <form onSubmit={submit} noValidate className="space-y-5">
          {formError ? <Alert tone="danger">{formError}</Alert> : null}

          <div className="grid gap-5 sm:grid-cols-[1fr_1.6fr]">
            <Field label="Course code" htmlFor="code" error={errors.code}>
              <Input
                id="code"
                value={values.code}
                onChange={update('code')}
                onBlur={blur('code')}
                placeholder="CS201"
                maxLength={12}
                autoCapitalize="characters"
                invalid={Boolean(errors.code)}
                aria-describedby={errors.code ? 'code-error' : undefined}
              />
            </Field>

            <Field label="Course title" htmlFor="title" error={errors.title}>
              <Input
                id="title"
                value={values.title}
                onChange={update('title')}
                onBlur={blur('title')}
                placeholder="Data Structures & Algorithms"
                maxLength={120}
                invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? 'title-error' : undefined}
              />
            </Field>
          </div>

          <Field label="Term" htmlFor="term" error={errors.term} hint="Optional — e.g. Semester 3 · 2026">
            <Input
              id="term"
              value={values.term}
              onChange={update('term')}
              onBlur={blur('term')}
              placeholder="Semester 3 · 2026"
              maxLength={60}
              invalid={Boolean(errors.term)}
              aria-describedby={errors.term ? 'term-error' : 'term-hint'}
            />
          </Field>

          <Field
            label="Description"
            htmlFor="description"
            error={errors.description}
            hint="Optional — a sentence or two about what the course covers."
          >
            <Textarea
              id="description"
              value={values.description}
              onChange={update('description')}
              placeholder="What will students learn in this course?"
              rows={4}
              maxLength={1000}
              invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? 'description-error' : 'description-hint'}
            />
          </Field>

          <div className="flex flex-col-reverse gap-2.5 border-t border-line pt-5 sm:flex-row sm:justify-end">
            <Button as={Link} to={isEdit ? `/admin/courses/${id}` : '/admin'} variant="secondary">
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {submitting ? (isEdit ? 'Saving…' : 'Creating…') : isEdit ? 'Save changes' : 'Create course'}
            </Button>
          </div>
        </form>
      </Card>

      {isEdit ? (
        <Card className="mt-6 border-danger/30 p-6">
          <h2 className="text-lg font-semibold text-ink">Danger zone</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Deleting this course removes its assignments, groups, enrollments and submission records. This cannot
            be undone.
          </p>
          <Button variant="danger" icon={Trash2} className="mt-4" onClick={() => setConfirmDelete(true)}>
            Delete course
          </Button>
        </Card>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => (deleting ? null : setConfirmDelete(false))}
        onConfirm={removeCourse}
        title="Delete this course?"
        description={`${values.code} ${values.title} and everything inside it will be removed for you and your students.`}
        confirmLabel="Delete course"
        tone="danger"
        loading={deleting}
      />
    </div>
  )
}
