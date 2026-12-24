import { useState } from 'react'
import useSWR from 'swr'
import { ListChecks } from 'lucide-react'
import { StudentAssignmentRow } from '../../components/AssignmentRow'
import { Alert, Button, Card, EmptyState, PageHeader, Skeleton, cn } from '../../components/ui'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'submitted', label: 'Submitted' },
]

export function StudentAssignments() {
  const { data, error, isLoading, mutate } = useSWR('/api/assignments')
  const [filter, setFilter] = useState('all')

  const assignments = data?.assignments || []
  const counts = {
    all: assignments.length,
    pending: assignments.filter((item) => item.status === 'pending').length,
    overdue: assignments.filter((item) => item.status === 'overdue').length,
    submitted: assignments.filter((item) => item.status === 'submitted').length,
  }
  const visible = filter === 'all' ? assignments : assignments.filter((item) => item.status === filter)

  return (
    <div>
      <PageHeader
        eyebrow="Student"
        title="All assignments"
        description="Every assignment across the courses you are enrolled in, sorted by due date."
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
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      ) : null}

      {data ? (
        <>
          <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filter assignments by status">
            {FILTERS.map((item) => {
              const active = filter === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(item.key)}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
                    active
                      ? 'border-brand bg-brand-soft text-brand-dark'
                      : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                  )}
                >
                  {item.label}
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-xs font-semibold',
                      active ? 'bg-brand text-white' : 'bg-ink/[0.06] text-muted'
                    )}
                  >
                    {counts[item.key]}
                  </span>
                </button>
              )
            })}
          </div>

          {visible.length === 0 ? (
            <EmptyState
              icon={ListChecks}
              title={filter === 'all' ? 'No assignments yet' : `No ${filter} assignments`}
            >
              {filter === 'all'
                ? 'When your professors post assignments for your courses, they will appear here.'
                : 'Try another filter to see the rest of your assignments.'}
            </EmptyState>
          ) : (
            <Card className="overflow-hidden p-0">
              <ul className="divide-y divide-line">
                {visible.map((assignment) => (
                  <StudentAssignmentRow key={assignment.id} assignment={assignment} showCourse />
                ))}
              </ul>
            </Card>
          )}
        </>
      ) : null}
    </div>
  )
}
