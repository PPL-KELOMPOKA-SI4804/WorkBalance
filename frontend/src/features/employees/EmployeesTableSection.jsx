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
import { ALL_VALUE } from './employeeMeta';

export default function EmployeesTableSection({
  columns,
  employees,
  departments,
  employmentTypes,
  loading,
  errorMsg,
  onRetry,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  departmentFilter,
  onDepartmentFilterChange,
  typeFilter,
  onTypeFilterChange,
  hasActiveFilters,
  onResetFilters,
  readOnly,
  onCreate,
  onRowClick,
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <DataTable
      title="Pegawai"
      countLabel="pegawai"
      columns={columns}
      data={employees}
      loading={loading}
      error={errorMsg}
      onRetry={onRetry}
      searchable
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder="Cari nama, kode, atau email..."
      pageSize={10}
      onRowClick={onRowClick}
      emptyTitle={
        hasActiveFilters
          ? 'Tidak ada pegawai yang sesuai filter'
          : 'Belum ada pegawai'
      }
      emptyDescription={
        hasActiveFilters
          ? 'Coba ubah kata kunci pencarian atau setel ulang filter yang aktif.'
          : 'Tambahkan data pegawai pertama untuk mulai memantau kondisi kerja tim.'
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
              Tambah Pegawai
            </Button>
          )}
        </div>
      }
      filterSlot={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            name="filter_status"
            value={statusFilter || ALL_VALUE}
            onValueChange={(val) => onStatusFilterChange(val === ALL_VALUE ? '' : val)}
          >
            <SelectTrigger
              id="emp-filter-status"
              className="h-8 w-36 rounded-[6px] text-xs data-[size=default]:h-8"
              aria-label="Filter Status Pegawai"
            >
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                <SelectItem value="active">Aktif</SelectItem>
                <SelectItem value="inactive">Nonaktif</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            name="filter_department"
            value={departmentFilter || ALL_VALUE}
            onValueChange={(val) => onDepartmentFilterChange(val === ALL_VALUE ? '' : val)}
          >
            <SelectTrigger
              id="emp-filter-department"
              className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
              aria-label="Filter Departemen"
            >
              <SelectValue placeholder="Semua Departemen" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Departemen</SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={String(dept.id)}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            name="filter_employment_type"
            value={typeFilter || ALL_VALUE}
            onValueChange={(val) => onTypeFilterChange(val === ALL_VALUE ? '' : val)}
          >
            <SelectTrigger
              id="emp-filter-type"
              className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
              aria-label="Filter Jenis Kepegawaian"
            >
              <SelectValue placeholder="Semua Kepegawaian" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Kepegawaian</SelectItem>
                {employmentTypes.map((typeItem) => (
                  <SelectItem key={typeItem.id} value={String(typeItem.id)}>
                    {typeItem.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <AnimatePresence initial={false}>
            {hasActiveFilters && (
              <motion.div
                key="emp-reset-filter"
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
            Tambah Pegawai
          </Button>
        ) : undefined
      }
    />
  );
}
