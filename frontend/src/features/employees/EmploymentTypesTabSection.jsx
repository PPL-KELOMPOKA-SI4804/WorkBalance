import { Plus, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/workbalance';

export default function EmploymentTypesTabSection({
  columns,
  employmentTypes,
  loading,
  errorMsg,
  onRetry,
  search,
  onSearchChange,
  readOnly,
  onCreate,
  onRowClick,
}) {
  const hasSearch = Boolean(search?.trim());

  const createButton = !readOnly ? (
    <Button
      variant="default"
      size="sm"
      onClick={onCreate}
      className="h-8 rounded-[6px] px-3 text-xs"
    >
      <Plus data-icon="inline-start" className="size-4" />
      Tambah Jenis Kepegawaian
    </Button>
  ) : undefined;

  return (
    <DataTable
      title="Jenis Kepegawaian"
      countLabel="kategori"
      columns={columns}
      data={employmentTypes}
      loading={loading}
      error={errorMsg}
      onRetry={onRetry}
      searchable
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder="Cari jenis kepegawaian..."
      pageSize={10}
      onRowClick={onRowClick}
      emptyTitle={
        hasSearch
          ? 'Tidak ada jenis kepegawaian yang sesuai pencarian'
          : 'Belum ada jenis kepegawaian'
      }
      emptyDescription={
        hasSearch
          ? 'Coba ubah kata kunci pencarian atau setel ulang pencarian.'
          : 'Tambahkan kategori hubungan kerja untuk menetapkan standar hari dan jam kerja normal.'
      }
      emptyAction={
        <div className="flex flex-wrap items-center justify-center gap-2">
          {hasSearch && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onSearchChange('')}
              className="h-8 rounded-[6px] text-xs"
            >
              <RotateCcw data-icon="inline-start" className="size-4" />
              Setel Ulang Pencarian
            </Button>
          )}
          {createButton}
        </div>
      }
      actionsSlot={createButton}
    />
  );
}
