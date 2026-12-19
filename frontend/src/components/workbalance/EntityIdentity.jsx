import { Building2, User } from 'lucide-react';
import { IssueKeyChip } from './IssueKeyChip';

/**
 * Compact employee identity block used across competency, operation, and detail views.
 */
export function EmployeeIdentity({ employee, fallback = '-' }) {
  if (!employee) {
    return <span className="text-xs text-muted-foreground">{fallback}</span>;
  }

  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5">
        {employee.employee_code ? (
          <IssueKeyChip code={employee.employee_code} />
        ) : null}
        <span className="truncate text-sm font-medium text-foreground">
          {employee.full_name || fallback}
        </span>
      </div>
      {employee.position?.title ? (
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {employee.position.title}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Reporter identity card block shared by safety incident and workplace issue detail sheets.
 */
export function ReporterDetailIdentity({ reporter }) {
  if (!reporter) {
    return <span className="text-xs text-muted-foreground">-</span>;
  }

  return (
    <div className="flex items-start gap-2.5">
      <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] text-muted-foreground">
        <User className="size-3.5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {reporter.employee_code ? (
            <IssueKeyChip code={reporter.employee_code} />
          ) : null}
          <span className="text-sm font-medium text-foreground">
            {reporter.full_name || '-'}
          </span>
        </div>
        {reporter.position?.title ? (
          <p className="mt-0.5 text-xs text-muted-foreground">
            {reporter.position.title}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Department identity card block shared by safety incident and workplace issue detail sheets.
 */
export function DepartmentDetailIdentity({ department }) {
  if (!department) {
    return <span className="text-xs text-muted-foreground">-</span>;
  }

  return (
    <div className="flex items-start gap-2.5">
      <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] text-muted-foreground">
        <Building2 className="size-3.5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {department.code ? <IssueKeyChip code={department.code} /> : null}
          <span className="text-sm font-medium text-foreground">
            {department.name || '-'}
          </span>
        </div>
      </div>
    </div>
  );
}
