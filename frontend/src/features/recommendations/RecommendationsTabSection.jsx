import { AlertCircle, RotateCcw, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DataTable, MonthPicker } from '@/components/workbalance';
import {
  ADOPTION_FILTER_OPTIONS,
  ALL_VALUE,
  PRIORITY_FILTER_OPTIONS,
  TRIGGER_FILTER_OPTIONS,
} from './recommendationMeta';

export default function RecommendationsTabSection({
  columns,
  recommendations,
  departments,
  loading,
  generating,
  error,
  period,
  onPeriodChange,
  departmentId,
  onDepartmentIdChange,
  trigger,
  onTriggerChange,
  priority,
  onPriorityChange,
  adopted,
  onAdoptedChange,
  search,
  onSearchChange,
  hasFilters,
  onResetFilters,
  onRetry,
  onGenerate,
}) {
  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-end justify-between gap-3 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-4 shadow-[var(--ds-shadow-raised)]">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Periode</span>
            <MonthPicker
              value={period}
              onChange={(val) => onPeriodChange(val || '')}
              clearable
              size="sm"
              className="w-44"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Departemen</span>
            <Select
              value={departmentId || ALL_VALUE}
              onValueChange={(val) => onDepartmentIdChange(val === ALL_VALUE ? '' : val)}
            >
              <SelectTrigger className="h-8 w-48 rounded-[6px] text-xs data-[size=default]:h-8">
                <SelectValue placeholder="Semua Departemen" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_VALUE}>Semua Departemen</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={String(dept.id)}>
                      {dept.code} - {dept.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Pemicu Aturan</span>
            <Select
              value={trigger || ALL_VALUE}
              onValueChange={(val) => onTriggerChange(val === ALL_VALUE ? '' : val)}
            >
              <SelectTrigger className="h-8 w-52 rounded-[6px] text-xs data-[size=default]:h-8">
                <SelectValue placeholder="Semua Pemicu" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_VALUE}>Semua Pemicu</SelectItem>
                  {TRIGGER_FILTER_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Prioritas</span>
            <Select
              value={priority || ALL_VALUE}
              onValueChange={(val) => onPriorityChange(val === ALL_VALUE ? '' : val)}
            >
              <SelectTrigger className="h-8 w-40 rounded-[6px] text-xs data-[size=default]:h-8">
                <SelectValue placeholder="Semua Prioritas" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_VALUE}>Semua Prioritas</SelectItem>
                  {PRIORITY_FILTER_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Adopsi</span>
            <Select
              value={adopted || ALL_VALUE}
              onValueChange={(val) => onAdoptedChange(val === ALL_VALUE ? '' : val)}
            >
              <SelectTrigger className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8">
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                  {ADOPTION_FILTER_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onResetFilters}
              className="h-8"
            >
              <RotateCcw className="size-4" />
              Reset
            </Button>
          )}
        </div>
      </section>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-danger-border bg-danger-subtle px-4 py-3 text-sm text-danger">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RotateCcw className="size-3.5" />
            Coba Lagi
          </Button>
        </div>
      )}

      <DataTable
        title="Daftar Rekomendasi Berbasis Aturan"
        countLabel="rekomendasi"
        columns={columns}
        data={recommendations}
        loading={loading}
        error={error}
        onRetry={onRetry}
        searchable
        searchPlaceholder="Cari judul, saran, pegawai, atau departemen..."
        searchValue={search}
        onSearchChange={onSearchChange}
        emptyTitle="Belum ada rekomendasi untuk filter ini"
        emptyDescription="Jalankan Evaluasi Rekomendasi untuk memindai Workload Risk tinggi, dimensi Decent Work terendah, dan gap kompetensi pada periode terpilih."
        emptyAction={
          <Button
            type="button"
            size="sm"
            onClick={onGenerate}
            disabled={generating}
          >
            <Sparkles className="size-4" />
            Evaluasi Rekomendasi Sekarang
          </Button>
        }
      />
    </div>
  );
}
