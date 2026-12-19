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
import { ALL_VALUE } from './positionMeta';

export default function PositionsTableSection({
  columns,
  positions,
  levelOptions,
  loading,
  errorMsg,
  onRetry,
  search,
  onSearchChange,
  levelFilter,
  onLevelFilterChange,
  hasActiveFilters,
  onResetFilters,
  readOnly,
  onCreate,
  onRowClick,
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <DataTable
      title="Jabatan"
      countLabel="jabatan"
      columns={columns}
      data={positions}
      loading={loading}
      error={errorMsg}
      onRetry={onRetry}
      searchable
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder="Cari jabatan, level, atau deskripsi..."
      pageSize={10}
      onRowClick={onRowClick}
      emptyTitle={
        hasActiveFilters
          ? 'Tidak ada jabatan yang sesuai filter'
          : 'Belum ada data jabatan'
      }
      emptyDescription={
        hasActiveFilters
          ? 'Coba ubah kata kunci pencarian atau setel ulang filter yang aktif.'
          : 'Tambahkan daftar posisi atau jabatan untuk memetakan peran pegawai dalam organisasi.'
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
              Tambah Jabatan
            </Button>
          )}
        </div>
      }
      filterSlot={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            name="filter_level"
            value={levelFilter || ALL_VALUE}
            onValueChange={(val) => onLevelFilterChange(val === ALL_VALUE ? '' : val)}
          >
            <SelectTrigger
              id="pos-filter-level"
              className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
              aria-label="Filter Level Jabatan"
            >
              <SelectValue placeholder="Semua Level" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Level</SelectItem>
                {levelOptions.map((lvl) => (
                  <SelectItem key={lvl} value={lvl}>
                    {lvl}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <AnimatePresence initial={false}>
            {hasActiveFilters && (
              <motion.div
                key="pos-reset-filter"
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
            Tambah Jabatan
          </Button>
        ) : undefined
      }
    />
  );
}
