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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MonthPicker } from '@/components/workbalance';
import { ALL_VALUE } from './analyticsUtils';

export function AnalyticsFilterToolbar({
  departments,
  departmentFilter,
  onDepartmentChange,
  monthsCount,
  onMonthsChange,
  periodFrom,
  onPeriodFromChange,
  periodTo,
  onPeriodToChange,
  granularity,
  onGranularityChange,
  hasActiveFilters,
  onReset,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-3.5 shadow-[var(--ds-shadow-raised)]">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          name="filter_department_id"
          value={departmentFilter || ALL_VALUE}
          onValueChange={(val) => onDepartmentChange(val === ALL_VALUE ? '' : val)}
        >
          <SelectTrigger
            id="trends-filter-department"
            size="sm"
            aria-label="Filter Departemen"
            className="h-8 w-48 rounded-[6px] text-xs"
          >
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

        <Select
          name="filter_months"
          value={monthsCount}
          onValueChange={onMonthsChange}
        >
          <SelectTrigger
            id="trends-filter-months"
            size="sm"
            aria-label="Rentang Bulan"
            className="h-8 w-40 rounded-[6px] text-xs"
          >
            <SelectValue placeholder="Rentang Bulan" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="3">3 Bulan Terakhir</SelectItem>
              <SelectItem value="4">4 Bulan Terakhir</SelectItem>
              <SelectItem value="6">6 Bulan Terakhir</SelectItem>
              <SelectItem value="12">12 Bulan Terakhir</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>

        <div className="w-40">
          <MonthPicker
            id="trends-period-from"
            size="sm"
            clearable
            placeholder="Dari bulan"
            ariaLabel="Periode Awal"
            value={periodFrom}
            onChange={onPeriodFromChange}
          />
        </div>

        <div className="w-40">
          <MonthPicker
            id="trends-period-to"
            size="sm"
            clearable
            placeholder="Sampai bulan"
            ariaLabel="Periode Akhir"
            value={periodTo}
            onChange={onPeriodToChange}
          />
        </div>

        <AnimatePresence initial={false}>
          {hasActiveFilters && (
            <motion.div
              key="trends-reset"
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
            >
              <Button variant="ghost" size="sm" onClick={onReset}>
                <RotateCcw className="size-4" data-icon="inline-start" />
                Reset
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Tabs value={granularity} onValueChange={onGranularityChange}>
        <TabsList>
          <TabsTrigger value="monthly" className="text-xs">
            Bulanan
          </TabsTrigger>
          <TabsTrigger value="weekly" className="text-xs">
            Mingguan
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </section>
  );
}
