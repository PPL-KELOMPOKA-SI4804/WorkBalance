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
import { ALL_VALUE } from './competencyUtils';

export function CompetencyAssessmentsTable({
  isEmployeeMode,
  columns,
  data,
  loading,
  error,
  onRetry,
  search,
  onSearchChange,
  gapStatusFilter,
  onGapStatusFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  competencyFilter,
  onCompetencyFilterChange,
  departmentFilter,
  onDepartmentFilterChange,
  categories,
  allCompetencies,
  departments,
  hasFilters,
  onResetFilters,
  onRowClick,
  onCreate,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <DataTable
      title={isEmployeeMode ? 'Daftar Kompetensi Saya' : 'Penilaian & Kesenjangan Pegawai'}
      countLabel="catatan"
      columns={columns}
      data={data}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchable
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder={
        isEmployeeMode
          ? 'Cari kompetensi atau kategori...'
          : 'Cari pegawai, kode, departemen, atau kompetensi...'
      }
      pageSize={10}
      onRowClick={onRowClick}
      emptyTitle={
        hasFilters ? 'Tidak ada catatan sesuai filter' : 'Belum ada catatan kompetensi'
      }
      emptyDescription={
        hasFilters
          ? 'Ubah kata kunci pencarian atau setel ulang filter untuk melihat penilaian kompetensi.'
          : isEmployeeMode
            ? 'Catat tingkat keterampilan Anda saat ini beserta level target pengembangan.'
            : 'Mulai catat level kompetensi pegawai untuk memetakan kesenjangan dan kebutuhan pelatihan tim.'
      }
      emptyAction={
        <div className="flex flex-wrap items-center justify-center gap-2">
          {hasFilters && (
            <Button variant="outline" size="sm" onClick={onResetFilters}>
              <RotateCcw className="size-4" data-icon="inline-start" />
              Reset Filter
            </Button>
          )}
          <Button variant="default" size="sm" onClick={onCreate}>
            <Plus className="size-4" data-icon="inline-start" />
            Catat Kompetensi
          </Button>
        </div>
      }
      filterSlot={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            name="filter_gap_status"
            value={gapStatusFilter || ALL_VALUE}
            onValueChange={(val) =>
              onGapStatusFilterChange(val === ALL_VALUE ? '' : val)
            }
          >
            <SelectTrigger
              id="comp-filter-gap"
              size="sm"
              aria-label="Filter Status Kesenjangan"
              className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
            >
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                <SelectItem value="critical_gap">Prioritas Pelatihan</SelectItem>
                <SelectItem value="gap">Perlu Pengembangan</SelectItem>
                <SelectItem value="met">Mencapai Target</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            name="filter_category"
            value={categoryFilter || ALL_VALUE}
            onValueChange={(val) =>
              onCategoryFilterChange(val === ALL_VALUE ? '' : val)
            }
          >
            <SelectTrigger
              id="comp-filter-category"
              size="sm"
              aria-label="Filter Kategori Kompetensi"
              className="h-8 w-40 rounded-[6px] text-xs data-[size=default]:h-8"
            >
              <SelectValue placeholder="Semua Kategori" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Kategori</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            name="filter_competency_id"
            value={competencyFilter || ALL_VALUE}
            onValueChange={(val) =>
              onCompetencyFilterChange(val === ALL_VALUE ? '' : val)
            }
          >
            <SelectTrigger
              id="comp-filter-competency"
              size="sm"
              aria-label="Filter Kompetensi"
              className="h-8 w-48 rounded-[6px] text-xs data-[size=default]:h-8"
            >
              <SelectValue placeholder="Semua Kompetensi" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Kompetensi</SelectItem>
                {allCompetencies.map((comp) => (
                  <SelectItem key={comp.id} value={String(comp.id)}>
                    {comp.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          {!isEmployeeMode && (
            <Select
              name="filter_department_id"
              value={departmentFilter || ALL_VALUE}
              onValueChange={(val) =>
                onDepartmentFilterChange(val === ALL_VALUE ? '' : val)
              }
            >
              <SelectTrigger
                id="comp-filter-department"
                size="sm"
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
          )}

          <AnimatePresence initial={false}>
            {hasFilters && (
              <motion.div
                key="comp-reset-filters"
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
          onClick={onCreate}
        >
          <Plus className="size-4" data-icon="inline-start" />
          Catat Kompetensi
        </Button>
      }
    />
  );
}
