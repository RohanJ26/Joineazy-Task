import { useState } from 'react'
import { Link } from 'react-router-dom'
import useSWR from 'swr'
import { ListChecks, Plus } from 'lucide-react'
import { ProfessorAssignmentRow } from '../../components/AssignmentRow'
import { Alert, Button, Card, EmptyState, PageHeader, Skeleton, cn } from '../../components/ui'

export function ProfessorAssignments() {
  const { data, error, isLoading, mutate } = useSWR('/api/assignments')
  const [courseFilter, setCourseFilter] = useState('all')

  const assignments = data?.assignments || []
  const courseCodes = [...new Set(assignments.map((item) => item.courseCode))]
  const visible = courseFilter === 'all' ? assignments : assignments.filter((item) => item.courseCode === courseFilter)

  return (
    <div>
      <PageHeader
        eyebrow="Professor"
        title="All assignments"
        description="Every assignment across the courses you teach, with live submission progress."
        actions={
          <Button as={Link} to="/admin/assignments/new" icon={Plus}>
            New assignment
          </Button>
        }
      />

      {error && !data ? (
        <>
          <Alert tone="danger" title="We could not load your assignments">
            {error.message}
          </Alert>
          <Button className="mt-4" variant="secondary" onClick={() => mutate()}>
            Try again
          </Button>
        </>
      ) : null}

      {isLoading && !data ? (
        <div className="space-y-3">
          <Skeleton className="h-9 w-72 rounded-full" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      ) : null}

      {data ? (
        <>
          {courseCodes.length > 1 ? (
            <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filter assignments by course">
              {[{ key: 'all', label: 'All courses' }, ...courseCodes.map((code) => ({ key: code, label: code }))].map(
                (item) => {
                  const active = courseFilter === item.key
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCourseFilter(item.key)}
                      className={cn(
                        'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
                        active
                          ? 'border-brand bg-brand-soft text-brand-dark'
                          : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                      )}
                    >
                      {item.label}
                    </button>
                  )
                }
              )}
            </div>
          ) : null}

          {visible.length === 0 ? (
            <EmptyState
              icon={ListChecks}
              title={assignments.length === 0 ? 'No assignments yet' : 'Nothing in this course'}
              action={
                assignments.length === 0 ? (
                  <Button as={Link} to="/admin/assignments/new" icon={Plus}>
                    Create an assignment
                  </Button>
                ) : null
              }
            >
              {assignments.length === 0
                ? 'Create an assignment for one of your courses. Students will see it on their dashboard right away.'
                : 'Pick another course to see its assignments.'}
            </EmptyState>
          ) : (
            <Card className="overflow-hidden p-0">
              <ul className="divide-y divide-line">
                {visible.map((assignment) => (
                  <ProfessorAssignmentRow key={assignment.id} assignment={assignment} />
                ))}
              </ul>
            </Card>
          )}
        </>
      ) : null}
    </div>
  )
}
