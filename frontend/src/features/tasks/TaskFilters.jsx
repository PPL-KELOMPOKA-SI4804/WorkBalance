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
import { ALL_VALUE } from './taskMeta';

export default function TaskFilters({
  statusFilter,
  onStatusFilterChange,
  priorityFilter,
  onPriorityFilterChange,
  departmentFilter,
  onDepartmentFilterChange,
  dueFilter,
  onDueFilterChange,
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
          id="tasks-filter-status"
          aria-label="Filter Status"
          className="h-8 w-36 rounded-[6px] text-xs data-[size=default]:h-8"
        >
          <SelectValue placeholder="Semua Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        name="priority_filter"
        value={priorityFilter || ALL_VALUE}
        onValueChange={(val) => onPriorityFilterChange(val === ALL_VALUE ? '' : val)}
      >
        <SelectTrigger
          id="tasks-filter-priority"
          aria-label="Filter Prioritas"
          className="h-8 w-36 rounded-[6px] text-xs data-[size=default]:h-8"
        >
          <SelectValue placeholder="Semua Prioritas" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>Semua Prioritas</SelectItem>
            <SelectItem value="critical">Kritis</SelectItem>
            <SelectItem value="high">Tinggi</SelectItem>
            <SelectItem value="medium">Sedang</SelectItem>
            <SelectItem value="low">Rendah</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        name="department_filter"
        value={departmentFilter || ALL_VALUE}
        onValueChange={(val) => onDepartmentFilterChange(val === ALL_VALUE ? '' : val)}
      >
        <SelectTrigger
          id="tasks-filter-department"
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
        name="due_filter"
        value={dueFilter || ALL_VALUE}
        onValueChange={(val) => onDueFilterChange(val === ALL_VALUE ? '' : val)}
      >
        <SelectTrigger
          id="tasks-filter-due"
          aria-label="Filter Tenggat"
          className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
        >
          <SelectValue placeholder="Semua Tenggat" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>Semua Tenggat</SelectItem>
            <SelectItem value="due_soon">Jatuh Tempo ≤ 7 Hari</SelectItem>
            <SelectItem value="overdue">Melewati Tenggat</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>

      <AnimatePresence initial={false}>
        {hasActiveFilters && (
          <motion.div
            key="tasks-reset-filters"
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
