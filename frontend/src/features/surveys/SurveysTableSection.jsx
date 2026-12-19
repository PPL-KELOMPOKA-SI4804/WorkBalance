import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Plus, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DataTable } from '@/components/workbalance';
import { ALL_VALUE } from './surveyMeta';

export function SurveysTableSection({
  columns,
  surveys,
  loading,
  errorMsg,
  onRetry,
  search,
  onSearchChange,
  activeFilter,
  onActiveFilterChange,
  hasActiveFilters,
  onResetFilters,
  isEmployee,
  canManage,
  onRowClick,
  onCreateSurvey,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <DataTable
      title="Periode Survei"
      countLabel="periode"
      columns={columns}
      data={surveys}
      loading={loading}
      error={errorMsg}
      onRetry={onRetry}
      searchable
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder="Cari judul atau periode survei..."
      pageSize={10}
      onRowClick={(row) => {
        if (isEmployee) {
          if (row.is_active) onRowClick(row);
        } else {
          onRowClick(row);
        }
      }}
      emptyTitle={
        hasActiveFilters ? 'Tidak ada survei sesuai filter' : 'Belum ada periode survei'
      }
      emptyDescription={
        hasActiveFilters
          ? 'Coba ubah kata kunci pencarian atau setel ulang filter.'
          : canManage
            ? 'Buat periode survei baru untuk mulai mengumpulkan umpan balik keseimbangan kerja pegawai.'
            : 'Belum ada kuesioner survei yang dibuka untuk periode ini.'
      }
      emptyAction={
        <div className="flex flex-wrap items-center justify-center gap-2">
          {hasActiveFilters && (
            <Button variant="outline" size="sm" onClick={onResetFilters}>
              <RotateCcw className="size-4" data-icon="inline-start" />
              Reset Filter
            </Button>
          )}
          {canManage && (
            <Button variant="default" size="sm" onClick={onCreateSurvey}>
              <Plus className="size-4" data-icon="inline-start" />
              Buat Survei
            </Button>
          )}
        </div>
      }
      filterSlot={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            name="filter_is_active"
            value={activeFilter || ALL_VALUE}
            onValueChange={(val) => onActiveFilterChange(val === ALL_VALUE ? '' : val)}
          >
            <SelectTrigger
              id="survey-filter-status"
              aria-label="Filter Status Periode"
              className="h-8 w-40 rounded-[6px] text-xs data-[size=default]:h-8"
            >
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                <SelectItem value="1">Dibuka</SelectItem>
                <SelectItem value="0">Ditutup</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <AnimatePresence initial={false}>
            {hasActiveFilters && (
              <motion.div
                key="survey-reset-filters"
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              >
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 rounded-[6px] text-xs"
                  onClick={onResetFilters}
                >
                  <RotateCcw className="size-4" data-icon="inline-start" />
                  Reset
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      }
      actionsSlot={
        canManage ? (
          <Button variant="default" size="sm" onClick={onCreateSurvey}>
            <Plus className="size-4" data-icon="inline-start" />
            Buat Survei
          </Button>
        ) : undefined
      }
    />
  );
}
