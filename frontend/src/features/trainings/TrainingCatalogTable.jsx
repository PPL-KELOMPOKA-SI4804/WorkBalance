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

export function TrainingCatalogTable({
  columns,
  data,
  loading,
  error,
  onRetry,
  search,
  onSearchChange,
  scheduleFilter,
  onScheduleFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  categories,
  hasActiveFilters,
  onResetFilters,
  onRowClick,
  onCreate,
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <DataTable
      title="Program Pelatihan"
      countLabel="program"
      columns={columns}
      data={data}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchable
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder="Cari judul, kategori, atau penyelenggara..."
      pageSize={10}
      onRowClick={onRowClick}
      emptyTitle={
        hasActiveFilters
          ? 'Tidak ada program pelatihan yang sesuai filter'
          : 'Belum ada program pelatihan'
      }
      emptyDescription={
        hasActiveFilters
          ? 'Coba ubah kata kunci pencarian atau setel ulang filter jadwal dan kategori.'
          : 'Tambahkan program pelatihan baru untuk mendokumentasikan pengembangan kompetensi tim.'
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
          <Button
            variant="default"
            size="sm"
            onClick={onCreate}
            className="h-8 rounded-[6px] px-3 text-xs"
          >
            <Plus data-icon="inline-start" className="size-4" />
            Tambah Pelatihan
          </Button>
        </div>
      }
      filterSlot={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            name="filter_schedule"
            value={scheduleFilter || ALL_VALUE}
            onValueChange={(val) =>
              onScheduleFilterChange(val === ALL_VALUE ? '' : val)
            }
          >
            <SelectTrigger
              id="training-filter-schedule"
              className="h-8 w-40 rounded-[6px] text-xs data-[size=default]:h-8"
              aria-label="Filter Status Jadwal"
            >
              <SelectValue placeholder="Semua Jadwal" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Jadwal</SelectItem>
                <SelectItem value="ongoing">Sedang Berjalan</SelectItem>
                <SelectItem value="upcoming">Akan Datang</SelectItem>
                <SelectItem value="ended">Selesai</SelectItem>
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
              id="training-filter-category"
              className="h-8 w-48 rounded-[6px] text-xs data-[size=default]:h-8"
              aria-label="Filter Kategori Pelatihan"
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

          <AnimatePresence initial={false}>
            {hasActiveFilters && (
              <motion.div
                key="training-reset-filter"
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
        <Button
          variant="default"
          size="sm"
          onClick={onCreate}
          className="h-8 rounded-[6px] px-3 text-xs"
        >
          <Plus data-icon="inline-start" className="size-4" />
          Tambah Pelatihan
        </Button>
      }
    />
  );
}
