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
import { DatePicker } from '@/components/workbalance';
import { ALL_VALUE } from './workLogMeta';

export default function WorkLogFilters({
  isEmployee,
  assignmentFilter,
  onAssignmentFilterChange,
  departmentFilter,
  onDepartmentFilterChange,
  employeeFilter,
  onEmployeeFilterChange,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  assignments,
  departments,
  employees,
  hasActiveFilters,
  onResetFilters,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        name="task_assignment_filter"
        value={assignmentFilter || ALL_VALUE}
        onValueChange={(val) => onAssignmentFilterChange(val === ALL_VALUE ? '' : val)}
      >
        <SelectTrigger
          id="wl-filter-assignment"
          aria-label="Filter penugasan tugas"
          className="h-8 w-52 rounded-[6px] text-xs data-[size=default]:h-8"
        >
          <SelectValue placeholder="Semua Penugasan Tugas" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>Semua Penugasan Tugas</SelectItem>
            {assignments.map((assign) => (
              <SelectItem key={assign.id} value={String(assign.id)}>
                {assign.task?.title || `Penugasan #${assign.id}`}
                {!isEmployee && assign.employee ? ` · ${assign.employee.full_name}` : ''}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      {!isEmployee && (
        <>
          <Select
            name="department_filter"
            value={departmentFilter || ALL_VALUE}
            onValueChange={(val) => onDepartmentFilterChange(val === ALL_VALUE ? '' : val)}
          >
            <SelectTrigger
              id="wl-filter-department"
              aria-label="Filter departemen"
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
                        <span className="font-mono text-xs text-muted-foreground">
                          {dept.code}
                        </span>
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
            name="employee_filter"
            value={employeeFilter || ALL_VALUE}
            onValueChange={(val) => onEmployeeFilterChange(val === ALL_VALUE ? '' : val)}
          >
            <SelectTrigger
              id="wl-filter-employee"
              aria-label="Filter pegawai"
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
        </>
      )}

      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <DatePicker
          id="wl-filter-date-from"
          value={dateFrom}
          onChange={onDateFromChange}
          placeholder="Dari tanggal"
          clearable
          size="sm"
          ariaLabel="Tanggal mulai"
          className="h-8 w-44 rounded-[6px] text-xs"
        />
        <span>s.d.</span>
        <DatePicker
          id="wl-filter-date-to"
          value={dateTo}
          onChange={onDateToChange}
          placeholder="Sampai tanggal"
          clearable
          size="sm"
          ariaLabel="Tanggal akhir"
          className="h-8 w-44 rounded-[6px] text-xs"
        />
      </div>

      <AnimatePresence initial={false}>
        {hasActiveFilters && (
          <motion.div
            key="wl-reset-filters"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.15 }}
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 rounded-[6px] text-xs"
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
