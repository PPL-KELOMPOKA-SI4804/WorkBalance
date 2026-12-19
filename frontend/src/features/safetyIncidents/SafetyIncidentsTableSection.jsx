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
import { ALL_VALUE } from './safetyIncidentMeta';

export function SafetyIncidentsTableSection({
  isEmployee,
  columns,
  incidents,
  departments,
  loading,
  errorMsg,
  onRetry,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  severityFilter,
  onSeverityFilterChange,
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
      title={isEmployee ? 'Riwayat Insiden K3 Saya' : 'Daftar Laporan Insiden K3'}
      countLabel="insiden"
      columns={columns}
      data={incidents}
      loading={loading}
      error={errorMsg}
      onRetry={onRetry}
      searchable
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder={
        isEmployee
          ? 'Cari lokasi, deskripsi, atau departemen...'
          : 'Cari pelapor, lokasi, deskripsi, atau departemen...'
      }
      pageSize={10}
      onRowClick={onRowClick}
      emptyTitle={
        hasActiveFilters
          ? 'Tidak ada insiden K3 sesuai filter'
          : 'Belum ada laporan insiden K3'
      }
      emptyDescription={
        hasActiveFilters
          ? 'Ubah kata kunci pencarian atau setel ulang filter untuk melihat laporan insiden.'
          : 'Laporkan bahaya kerja, kerusakan peralatan, atau insiden keselamatan agar segera dimitigasi.'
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
            Laporkan Insiden K3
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
              id="si-filter-status"
              size="sm"
              aria-label="Filter status insiden K3"
              className="h-8 w-40 rounded-[6px] text-xs data-[size=default]:h-8"
            >
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                <SelectItem value="reported">Dilaporkan</SelectItem>
                <SelectItem value="investigating">Investigasi</SelectItem>
                <SelectItem value="resolved">Selesai</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            name="filter_severity"
            value={severityFilter || ALL_VALUE}
            onValueChange={(val) => onSeverityFilterChange(val === ALL_VALUE ? '' : val)}
          >
            <SelectTrigger
              id="si-filter-severity"
              size="sm"
              aria-label="Filter tingkat keparahan K3"
              className="h-8 w-40 rounded-[6px] text-xs data-[size=default]:h-8"
            >
              <SelectValue placeholder="Semua Keparahan" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Keparahan</SelectItem>
                <SelectItem value="severe">Berat</SelectItem>
                <SelectItem value="moderate">Sedang</SelectItem>
                <SelectItem value="minor">Ringan</SelectItem>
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
              id="si-filter-department"
              size="sm"
              aria-label="Filter departemen insiden K3"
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
                key="si-reset-filters"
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
          Laporkan Insiden K3
        </Button>
      }
    />
  );
}
