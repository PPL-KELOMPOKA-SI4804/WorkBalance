import {
  AlertCircle,
  Columns3,
  History,
  List,
  ListChecks,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { formatDate } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  DataTable,
  IssueKeyChip,
  KanbanBoard,
} from '@/components/workbalance';
import {
  ACTION_KANBAN_COLUMNS,
  ACTION_STATUS_OPTIONS,
  ALL_VALUE,
} from './recommendationMeta';

export default function ImprovementActionsTabSection({
  columns,
  actions,
  departments,
  employees,
  loading,
  error,
  viewMode,
  onViewModeChange,
  movingActionId,
  departmentId,
  onDepartmentIdChange,
  status,
  onStatusChange,
  picId,
  onPicIdChange,
  search,
  onSearchChange,
  hasFilters,
  onResetFilters,
  onRetry,
  onMoveStatus,
  onOpenDetail,
  onOpenManualCreate,
}) {
  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-end justify-between gap-3 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-4 shadow-[var(--ds-shadow-raised)]">
        <div className="flex flex-wrap items-end gap-3">
          {viewMode === 'board' && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">Cari Rencana</span>
              <div className="relative w-56">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--ds-icon-subtlest)]"
                />
                <Input
                  id="actions-board-search"
                  value={search}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Cari judul atau PIC..."
                  className="h-8 rounded-[6px] pl-8 pr-7 text-xs"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label="Hapus pencarian"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-[4px] p-0.5 text-muted-foreground hover:bg-hover-surface-strong hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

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
            <span className="text-xs font-medium text-muted-foreground">Status Progres</span>
            <Select
              value={status || ALL_VALUE}
              onValueChange={(val) => onStatusChange(val === ALL_VALUE ? '' : val)}
            >
              <SelectTrigger className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8">
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                  {ACTION_STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Pegawai PIC</span>
            <Select
              value={picId || ALL_VALUE}
              onValueChange={(val) => onPicIdChange(val === ALL_VALUE ? '' : val)}
            >
              <SelectTrigger className="h-8 w-52 rounded-[6px] text-xs data-[size=default]:h-8">
                <SelectValue placeholder="Semua PIC" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_VALUE}>Semua PIC</SelectItem>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={String(emp.id)}>
                      {emp.employee_code} - {emp.full_name}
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

        <div className="flex items-center gap-2">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            spacing={0}
            aria-label="Pilih tampilan tindak lanjut"
            value={viewMode}
            onValueChange={(val) => {
              if (val) onViewModeChange(val);
            }}
          >
            <ToggleGroupItem value="list" aria-label="Tampilan Daftar">
              <List className="size-3.5" />
              <span>Daftar</span>
            </ToggleGroupItem>
            <ToggleGroupItem value="board" aria-label="Tampilan Papan Kanban">
              <Columns3 className="size-3.5" />
              <span>Papan</span>
            </ToggleGroupItem>
          </ToggleGroup>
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

      {viewMode === 'list' ? (
        <DataTable
          title="Daftar Rencana Tindak Lanjut Perbaikan"
          countLabel="tindak lanjut"
          columns={columns}
          data={actions}
          loading={loading}
          error={error}
          onRetry={onRetry}
          onRowClick={(item) => onOpenDetail(item)}
          searchable
          searchPlaceholder="Cari judul, rencana, departemen, atau nama PIC..."
          searchValue={search}
          onSearchChange={onSearchChange}
          emptyTitle="Belum ada rencana tindak lanjut"
          emptyDescription="Adopsi rekomendasi dari tab Rekomendasi Otomatis atau buat rencana tindak lanjut manual dengan menetapkan PIC dan tenggat waktu."
          emptyAction={
            <Button type="button" size="sm" onClick={onOpenManualCreate}>
              <Plus className="size-4" />
              Tambah Rencana Manual
            </Button>
          }
        />
      ) : (
        <KanbanBoard
          columns={ACTION_KANBAN_COLUMNS}
          items={actions}
          loading={loading}
          error={error}
          onRetry={onRetry}
          canMove
          movingItemId={movingActionId}
          onMoveStatus={onMoveStatus}
          onCardClick={onOpenDetail}
          emptyTitle="Belum ada rencana tindak lanjut"
          emptyDescription="Adopsi rekomendasi dari tab Rekomendasi Otomatis atau buat rencana tindak lanjut manual untuk memantau status pada papan."
          emptyAction={
            <Button type="button" size="sm" onClick={onOpenManualCreate}>
              <Plus className="size-4" />
              Tambah Rencana Manual
            </Button>
          }
          getCardProps={(item) => ({
            keyPrefix: 'ACT',
            keyId: item.id,
            keyIcon: ListChecks,
            keyTone: 'info',
            title: item.title,
            subtitle: item.action_plan,
            badges: [
              {
                key: `src-${item.id}`,
                tone: item.recommendation_id ? 'discovery' : 'neutral',
                label: item.recommendation_id ? 'Rekomendasi' : 'Manual',
              },
              ...(item.department?.code
                ? [
                    <IssueKeyChip
                      key={`dept-${item.id}`}
                      code={item.department.code}
                      size="sm"
                    />,
                  ]
                : []),
              ...(item.is_overdue
                ? [
                    {
                      key: `due-${item.id}`,
                      tone: 'danger',
                      label: 'Terlambat',
                      appearance: 'bold',
                    },
                  ]
                : []),
            ],
            meta: (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <History className="size-3" />
                <span>{item.updates_count ?? 0} catatan audit</span>
              </span>
            ),
            dueLabel: formatDate(item.due_date),
            isOverdue: Boolean(item.is_overdue),
            assigneeName: item.pic_employee?.full_name,
            assigneeCode: item.pic_employee?.employee_code,
          })}
        />
      )}
    </div>
  );
}
