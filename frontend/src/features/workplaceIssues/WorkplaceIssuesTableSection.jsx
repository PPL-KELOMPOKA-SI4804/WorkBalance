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
import { ALL_VALUE } from './workplaceIssueMeta';

export function WorkplaceIssuesTableSection({
  isEmployee,
  columns,
  issues,
  categoryOptions,
  departments,
  loading,
  errorMsg,
  onRetry,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  departmentFilter,
  onDepartmentFilterChange,
  hasActiveFilters,
  onResetFilters,
  onRowClick,
  onCreateClick,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <DataTable
      title={isEmployee ? 'Laporan Saya' : 'Laporan Masuk'}
      countLabel="laporan"
      columns={columns}
      data={issues}
      loading={loading}
      error={errorMsg}
      onRetry={onRetry}
      searchable
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder="Cari kategori, deskripsi, atau pelapor..."
      pageSize={10}
      onRowClick={onRowClick}
      emptyTitle={
        hasActiveFilters
          ? 'Tidak ada laporan sesuai filter'
          : 'Belum ada laporan permasalahan'
      }
      emptyDescription={
        hasActiveFilters
          ? 'Tidak ditemukan laporan yang sesuai dengan kata kunci atau filter yang dipilih.'
          : isEmployee
            ? 'Anda belum mengirimkan laporan permasalahan tempat kerja. Gunakan tombol di bawah jika ada kendala yang perlu ditindaklanjuti.'
            : 'Belum ada laporan permasalahan kerja yang tercatat pada sistem.'
      }
      emptyAction={
        <div className="flex flex-wrap items-center justify-center gap-2">
          {hasActiveFilters && (
            <Button variant="outline" size="sm" onClick={onResetFilters}>
              <RotateCcw className="size-4" data-icon="inline-start" />
              Reset Filter
            </Button>
          )}
          <Button variant="default" size="sm" onClick={onCreateClick}>
            <Plus className="size-4" data-icon="inline-start" />
            Laporkan Masalah
          </Button>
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
              id="wi-filter-status"
              size="sm"
              aria-label="Filter status penanganan"
              className="h-8 w-36 rounded-[6px] text-xs data-[size=default]:h-8"
            >
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                <SelectItem value="open">Menunggu</SelectItem>
                <SelectItem value="in_progress">Ditangani</SelectItem>
                <SelectItem value="resolved">Selesai</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            name="filter_category"
            value={categoryFilter || ALL_VALUE}
            onValueChange={(val) => onCategoryFilterChange(val === ALL_VALUE ? '' : val)}
          >
            <SelectTrigger
              id="wi-filter-category"
              size="sm"
              aria-label="Filter kategori permasalahan"
              className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
            >
              <SelectValue placeholder="Semua Kategori" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Kategori</SelectItem>
                {categoryOptions.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            name="filter_department_id"
            value={departmentFilter || ALL_VALUE}
            onValueChange={(val) =>
              onDepartmentFilterChange(val === ALL_VALUE ? '' : val)
            }
          >
            <SelectTrigger
              id="wi-filter-department"
              size="sm"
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
                    <span className="inline-flex items-center gap-2">
                      <span className="font-mono text-xs font-normal text-muted-foreground">
                        {dept.code}
                      </span>
                      <span>{dept.name}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <AnimatePresence initial={false}>
            {hasActiveFilters && (
              <motion.div
                key="wi-reset-filters"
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
        <Button
          variant="default"
          size="sm"
          className="h-8 rounded-[6px] text-xs"
          onClick={onCreateClick}
        >
          <Plus className="size-4" data-icon="inline-start" />
          Laporkan Masalah
        </Button>
      }
    />
  );
}
