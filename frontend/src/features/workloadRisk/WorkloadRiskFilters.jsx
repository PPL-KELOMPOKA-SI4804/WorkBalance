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
import { WeekPicker } from '@/components/workbalance';
import { ALL_VALUE } from './workloadRiskUtils';

export function WorkloadRiskFilters({
  isEmployee,
  periodWeek,
  defaultPeriodWeek,
  onPeriodWeekChange,
  departmentFilter,
  onDepartmentChange,
  departments,
  riskCategory,
  onRiskCategoryChange,
  overrideFilter,
  onOverrideFilterChange,
  hasActiveFilters,
  onReset,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <WeekPicker
        id="wr-period-week"
        size="sm"
        value={periodWeek || defaultPeriodWeek || ''}
        onChange={onPeriodWeekChange}
        clearable={Boolean(periodWeek)}
        placeholder="Pilih minggu"
        ariaLabel="Pilih minggu periode"
        className="w-60"
      />

      {!isEmployee && (
        <>
          <Select
            value={departmentFilter || ALL_VALUE}
            onValueChange={(val) =>
              onDepartmentChange(val === ALL_VALUE ? '' : val)
            }
          >
            <SelectTrigger id="wr-dept-filter" size="sm" className="h-8 w-44 rounded-[6px] text-xs">
              <SelectValue placeholder="Semua Departemen" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Departemen</SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={String(dept.id)}>
                    <span className="inline-flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {dept.code}
                      </span>
                      <span>{dept.name}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select value={riskCategory} onValueChange={onRiskCategoryChange}>
            <SelectTrigger id="wr-risk-filter" size="sm" className="h-8 w-36 rounded-[6px] text-xs">
              <SelectValue placeholder="Semua Risiko" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Risiko</SelectItem>
                <SelectItem value="high">Risiko Tinggi</SelectItem>
                <SelectItem value="medium">Risiko Sedang</SelectItem>
                <SelectItem value="low">Risiko Rendah</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select value={overrideFilter} onValueChange={onOverrideFilterChange}>
            <SelectTrigger id="wr-override-filter" size="sm" className="h-8 w-40 rounded-[6px] text-xs">
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                <SelectItem value="override">Override PP 35</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </>
      )}

      <AnimatePresence initial={false}>
        {hasActiveFilters && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.14 }}
          >
            <Button variant="ghost" size="sm" onClick={onReset}>
              <RotateCcw data-icon="inline-start" />
              Reset
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
