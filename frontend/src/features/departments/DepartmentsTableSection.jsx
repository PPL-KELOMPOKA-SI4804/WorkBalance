import { Plus, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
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
import { ALL_VALUE } from './departmentMeta';

export default function DepartmentsTableSection({
  columns,
  departments,
  loading,
  errorMsg,
  onRetry,
  search,
  onSearchChange,
  managerFilter,
  onManagerFilterChange,
  hasActiveFilters,
  onResetFilters,
  readOnly,
  onCreate,
  onRowClick,
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <DataTable
      title="Departemen"
      countLabel="departemen"
      columns={columns}
      data={departments}
      loading={loading}
      error={errorMsg}
      onRetry={onRetry}
      searchable
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder="Cari kode, nama, atau manajer..."
      pageSize={10}
      onRowClick={onRowClick}
      emptyTitle={
        hasActiveFilters
          ? 'Tidak ada departemen yang sesuai filter'
          : 'Belum ada departemen'
      }
      emptyDescription={
        hasActiveFilters
          ? 'Coba ubah kata kunci pencarian atau setel ulang filter yang aktif.'
          : 'Tambahkan unit departemen untuk mengelompokkan pegawai dan analisis Decent Work Score.'
      }
      emptyAction={
        <div className="flex flex-wrap items-center justify-center gap-2">
          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={onResetFilters}
              className="h-8 rounded-[6px] text-xs"
            >
              <RotateCcw data-icon="inline-start" className="size-4" />
              Setel Ulang Filter
            </Button>
          )}
          {!readOnly && (
            <Button
              variant="default"
              size="sm"
              onClick={onCreate}
              className="h-8 rounded-[6px] px-3 text-xs"
            >
              <Plus data-icon="inline-start" className="size-4" />
              Tambah Departemen
            </Button>
          )}
        </div>
      }
      filterSlot={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            name="filter_manager"
            value={managerFilter || ALL_VALUE}
            onValueChange={(val) => onManagerFilterChange(val === ALL_VALUE ? '' : val)}
          >
            <SelectTrigger
              id="dept-filter-manager"
              className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
              aria-label="Filter Status Manajer"
            >
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                <SelectItem value="with_manager">Memiliki Manajer</SelectItem>
                <SelectItem value="without_manager">Belum Ada Manajer</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <AnimatePresence initial={false}>
            {hasActiveFilters && (
              <motion.div
                key="dept-reset-filter"
                initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.15 }}
              >
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onResetFilters}
                  className="h-8 rounded-[6px] text-xs"
                >
                  <RotateCcw data-icon="inline-start" className="size-4" />
                  Reset
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      }
      actionsSlot={
        !readOnly ? (
          <Button
            variant="default"
            size="sm"
            onClick={onCreate}
            className="h-8 rounded-[6px] px-3 text-xs"
          >
            <Plus data-icon="inline-start" className="size-4" />
            Tambah Departemen
          </Button>
        ) : undefined
      }
    />
  );
}
