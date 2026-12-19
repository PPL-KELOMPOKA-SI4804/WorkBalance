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
import { ALL_VALUE } from './trainingUtils';

export function ParticipationTable({
  readOnly,
  columns,
  data,
  loading,
  error,
  onRetry,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  trainingFilter,
  onTrainingFilterChange,
  departmentFilter,
  onDepartmentFilterChange,
  trainings,
  departments,
  hasActiveFilters,
  onResetFilters,
  onRowClick,
  onCreate,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <DataTable
      title="Riwayat Partisipasi"
      countLabel="peserta"
      columns={columns}
      data={data}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchable
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder="Cari nama, kode, atau pelatihan..."
      pageSize={10}
      onRowClick={onRowClick}
      emptyTitle={
        hasActiveFilters
          ? 'Tidak ada data sesuai filter'
          : 'Belum ada pendaftaran pelatihan'
      }
      emptyDescription={
        hasActiveFilters
          ? 'Ubah kata kunci pencarian atau setel ulang filter untuk melihat data peserta pelatihan.'
          : readOnly
            ? 'Anda belum terdaftar pada program pelatihan mana pun saat ini.'
            : 'Daftarkan pegawai ke program pelatihan untuk memantau perkembangan dan kelulusan kompetensi.'
      }
      emptyAction={
        <div className="flex flex-wrap items-center justify-center gap-2">
          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              className="h-8 rounded-[6px] text-xs"
              onClick={onResetFilters}
            >
              <RotateCcw className="size-4" data-icon="inline-start" />
              Reset Filter
            </Button>
          )}
          {!readOnly && (
            <Button
              variant="default"
              size="sm"
              className="h-8 rounded-[6px] px-3 text-xs"
              onClick={onCreate}
            >
              <Plus className="size-4" data-icon="inline-start" />
              Daftarkan Peserta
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
              id="tp-filter-status"
              aria-label="Filter Status Partisipasi"
              className="h-8 w-40 rounded-[6px] text-xs data-[size=default]:h-8"
            >
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                <SelectItem value="enrolled">Terdaftar</SelectItem>
                <SelectItem value="completed">Lulus</SelectItem>
                <SelectItem value="dropped">Batal / Mundur</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          {!readOnly && (
            <>
              <Select
                name="filter_training_id"
                value={trainingFilter || ALL_VALUE}
                onValueChange={(val) =>
                  onTrainingFilterChange(val === ALL_VALUE ? '' : val)
                }
              >
                <SelectTrigger
                  id="tp-filter-training"
                  aria-label="Filter Program Pelatihan"
                  className="h-8 w-48 rounded-[6px] text-xs data-[size=default]:h-8"
                >
                  <SelectValue placeholder="Semua Pelatihan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={ALL_VALUE}>Semua Pelatihan</SelectItem>
                    {trainings.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.title}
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
                  id="tp-filter-department"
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
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </>
          )}

          <AnimatePresence initial={false}>
            {hasActiveFilters && (
              <motion.div
                key="tp-reset-filters"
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
        !readOnly ? (
          <Button
            variant="default"
            size="sm"
            className="h-8 rounded-[6px] px-3 text-xs"
            onClick={onCreate}
          >
            <Plus className="size-4" data-icon="inline-start" />
            Daftarkan Peserta
          </Button>
        ) : undefined
      }
    />
  );
}
