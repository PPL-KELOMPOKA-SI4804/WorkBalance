import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ALL_VALUE } from './taskAssignmentMeta';

export default function TaskAssignmentFilters({
  readOnly,
  statusFilter,
  onStatusFilterChange,
  employeeFilter,
  onEmployeeFilterChange,
  departmentFilter,
  onDepartmentFilterChange,
  deadlineFilter,
  onDeadlineFilterChange,
  employees,
  departments,
  hasActiveFilters,
  onResetFilters,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        name="status_filter"
        value={statusFilter || ALL_VALUE}
        onValueChange={(val) => onStatusFilterChange(val === ALL_VALUE ? '' : val)}
      >
        <SelectTrigger
          id="assignments-filter-status"
          aria-label="Filter Status"
          className="h-8 w-36 rounded-[6px] text-xs data-[size=default]:h-8"
        >
          <SelectValue placeholder="Semua Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
            <SelectItem value="assigned">Assigned</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>

      {!readOnly && (
        <Select
          name="employee_filter"
          value={employeeFilter || ALL_VALUE}
          onValueChange={(val) => onEmployeeFilterChange(val === ALL_VALUE ? '' : val)}
        >
          <SelectTrigger
            id="assignments-filter-employee"
            aria-label="Filter Pegawai"
            className="h-8 w-48 rounded-[6px] text-xs data-[size=default]:h-8"
          >
            <SelectValue placeholder="Semua Pegawai" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL_VALUE}>Semua Pegawai</SelectItem>
              {employees.map((emp) => (
                <SelectItem key={emp.id} value={String(emp.id)}>
                  <span className="inline-flex items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      {emp.employee_code}
                    </span>
                    <span>{emp.full_name}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}

      <Select
        name="department_filter"
        value={departmentFilter || ALL_VALUE}
        onValueChange={(val) => onDepartmentFilterChange(val === ALL_VALUE ? '' : val)}
      >
        <SelectTrigger
          id="assignments-filter-department"
          aria-label="Filter Departemen"
          className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
        >
          <SelectValue placeholder="Semua Departemen" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>Semua Departemen</SelectItem>
            {departments.map((dept) => (
              <SelectItem key={dept.id} value={String(dept.id)}>
                {dept.code ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">{dept.code}</span>
                    <span>{dept.name}</span>
                  </span>
                ) : (
                  dept.name
                )}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        name="deadline_filter"
        value={deadlineFilter || ALL_VALUE}
        onValueChange={(val) => onDeadlineFilterChange(val === ALL_VALUE ? '' : val)}
      >
        <SelectTrigger
          id="assignments-filter-deadline"
          aria-label="Filter Tenggat"
          className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
        >
          <SelectValue placeholder="Semua Tenggat" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>Semua Tenggat</SelectItem>
            <SelectItem value="due_soon">Tenggat ≤ 7 Hari</SelectItem>
            <SelectItem value="overdue">Melewati Tenggat</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>

      <AnimatePresence initial={false}>
        {hasActiveFilters && (
          <motion.div
            key="assignments-reset-filters"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.15 }}
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8"
              onClick={onResetFilters}
            >
              <RotateCcw data-icon="inline-start" className="size-4" />
              Reset
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
