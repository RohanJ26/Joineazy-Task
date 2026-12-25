import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ChevronRight, Clock, Users, User } from 'lucide-react'
import { Badge, ProgressBar, StatusBadge, TypeBadge } from './ui'
import { dueLabel, formatWhen } from '../format'

const statusIcons = {
  submitted: { icon: CheckCircle2, className: 'bg-success-soft text-success' },
  pending: { icon: Clock, className: 'bg-amber-soft text-amber' },
  overdue: { icon: AlertTriangle, className: 'bg-danger-soft text-danger' },
}

export function StudentAssignmentRow({ assignment, showCourse = false }) {
  const config = statusIcons[assignment.status] || statusIcons.pending
  const Icon = config.icon

  return (
    <li>
      <Link
        to={`/assignments/${assignment.id}`}
        className="group flex items-center gap-4 px-4 py-4 transition-colors hover:bg-canvas sm:px-5"
      >
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${config.className}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-ink transition-colors group-hover:text-brand-dark">
            {assignment.title}
          </p>
          <p className="mt-0.5 truncate text-sm text-muted">
            {showCourse ? `${assignment.courseCode} · ` : ''}
            {dueLabel(assignment.dueAt)}
            {assignment.submissionType === 'group' && assignment.group ? ` · ${assignment.group.name}` : ''}
          </p>
        </div>
        <div className="hidden items-center gap-2 sm:flex">
          <TypeBadge type={assignment.submissionType} />
          <StatusBadge status={assignment.status} />
        </div>
        <ChevronRight
          className="h-4 w-4 shrink-0 text-muted/60 transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
          aria-hidden="true"
        />
      </Link>
    </li>
  )
}

export function ProfessorAssignmentRow({ assignment }) {
  const isGroup = assignment.submissionType === 'group'
  const TypeIcon = isGroup ? Users : User
  const progress = assignment.progress

  return (
    <li>
      <Link
        to={`/admin/assignments/${assignment.id}`}
        className="group flex flex-col gap-4 px-4 py-5 transition-colors hover:bg-canvas sm:px-5 lg:flex-row lg:items-center"
      >
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-dark">
            <TypeIcon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold text-ink transition-colors group-hover:text-brand-dark">
              {assignment.title}
            </p>
            <p className="mt-0.5 text-sm text-muted">
              {assignment.courseCode} ·{' '}
              {isGroup
                ? assignment.groupTargeting === 'selected'
                  ? `Group · ${progress.total} selected ${progress.total === 1 ? 'group' : 'groups'}`
                  : 'Group'
                : 'Individual'}{' '}
              · Due {formatWhen(assignment.dueAt)}
            </p>
          </div>
        </div>

        <div className="w-full shrink-0 lg:w-60">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
            <span className="font-medium text-ink">
              {progress.submitted}/{progress.total} {isGroup ? 'groups' : 'students'}
            </span>
            <span className="text-muted">{progress.percent}%</span>
          </div>
          <ProgressBar
            value={progress.percent}
            tone={progress.overdue > 0 ? 'danger' : assignment.isComplete ? 'success' : 'brand'}
            label={`${progress.percent}% acknowledged`}
          />
        </div>

        <div className="flex shrink-0 items-center gap-3 lg:w-36 lg:justify-end">
          {assignment.isComplete ? (
            <Badge tone="success" icon={CheckCircle2}>
              Complete
            </Badge>
          ) : progress.overdue > 0 ? (
            <Badge tone="danger" icon={AlertTriangle}>
              {progress.overdue} overdue
            </Badge>
          ) : (
            <Badge tone="neutral" icon={Clock}>
              Open
            </Badge>
          )}
          <ChevronRight
            className="hidden h-4 w-4 text-muted/60 transition-transform group-hover:translate-x-0.5 group-hover:text-brand lg:block"
            aria-hidden="true"
          />
        </div>
      </Link>
    </li>
  )
}
