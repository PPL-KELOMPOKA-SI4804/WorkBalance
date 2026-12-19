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

export function CompetencyCatalogTable({
  columns,
  data,
  loading,
  error,
  onRetry,
  search,
  onSearchChange,
  categoryFilter,
  onCategoryFilterChange,
  categories,
  hasFilters,
  onResetFilters,
  onCreate,
}) {
  return (
    <DataTable
      title="Katalog Master Kompetensi"
      countLabel="kompetensi"
      columns={columns}
      data={data}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchable
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder="Cari nama, kategori, atau deskripsi kompetensi..."
      pageSize={10}
      emptyTitle={
        hasFilters ? 'Tidak ada kompetensi sesuai filter' : 'Belum ada katalog kompetensi'
      }
      emptyDescription={
        hasFilters
          ? 'Ubah kata kunci pencarian atau pilih kategori lain.'
          : 'Tambahkan daftar kompetensi standar organisasi sebagai acuan penilaian.'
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
            Tambah Kompetensi
          </Button>
        </div>
      }
      filterSlot={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            name="catalog_filter_category"
            value={categoryFilter || ALL_VALUE}
            onValueChange={(val) =>
              onCategoryFilterChange(val === ALL_VALUE ? '' : val)
            }
          >
            <SelectTrigger
              id="catalog-filter-category"
              size="sm"
              aria-label="Filter Kategori Katalog"
              className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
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

          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 rounded-[6px] text-xs"
              onClick={onResetFilters}
            >
              <RotateCcw className="size-4" data-icon="inline-start" />
              Reset
            </Button>
          )}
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
          Tambah Kompetensi
        </Button>
      }
    />
  );
}
