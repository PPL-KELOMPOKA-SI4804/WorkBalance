import { useMemo } from 'react';
import { Columns3, List, Plus, RotateCcw } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { DataTable } from '@/components/workbalance';
import TaskBoardSection from '@/features/tasks/TaskBoardSection';
import { createTaskColumns } from '@/features/tasks/taskColumns';
import TaskDeleteDialog from '@/features/tasks/TaskDeleteDialog';
import TaskDetailSheet from '@/features/tasks/TaskDetailSheet';
import TaskFilters from '@/features/tasks/TaskFilters';
import TaskFormSheet from '@/features/tasks/TaskFormSheet';
import TaskKpiGrid from '@/features/tasks/TaskKpiGrid';
import { useTasksController } from '@/features/tasks/useTasksController';

export default function TasksPage({ readOnly = false }) {
  const ctrl = useTasksController({ readOnly });

  const columns = useMemo(
    () =>
      createTaskColumns({
        readOnly,
        onEdit: ctrl.openEditSheet,
        onDelete: ctrl.setDeletingTask,
      }),
    [readOnly, ctrl.openEditSheet, ctrl.setDeletingTask]
  );

  const viewSwitcher = (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      spacing={0}
      aria-label="Pilih tampilan tugas"
      value={ctrl.viewMode}
      onValueChange={(val) => {
        if (val) ctrl.setViewMode(val);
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
  );

  const primaryCreateButton = !readOnly ? (
    <Button
      type="button"
      variant="default"
      size="sm"
      className="h-8 px-3"
      onClick={ctrl.openCreateSheet}
    >
      <Plus data-icon="inline-start" className="size-4" />
      Tambah Tugas
    </Button>
  ) : null;

  const filterControls = (
    <TaskFilters
      statusFilter={ctrl.statusFilter}
      onStatusFilterChange={ctrl.setStatusFilter}
      priorityFilter={ctrl.priorityFilter}
      onPriorityFilterChange={ctrl.setPriorityFilter}
      departmentFilter={ctrl.departmentFilter}
      onDepartmentFilterChange={ctrl.setDepartmentFilter}
      dueFilter={ctrl.dueFilter}
      onDueFilterChange={ctrl.setDueFilter}
      departments={ctrl.departments}
      hasActiveFilters={ctrl.hasActiveFilters}
      onResetFilters={ctrl.resetFilters}
    />
  );

  const emptyAction = (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {ctrl.hasActiveFilters && (
        <Button type="button" variant="outline" size="sm" onClick={ctrl.resetFilters}>
          <RotateCcw data-icon="inline-start" className="size-4" />
          Setel Ulang Filter
        </Button>
      )}
      {primaryCreateButton}
    </div>
  );

  return (
    <AppShell
      title={readOnly ? 'Tugas Tim' : 'Katalog Tugas'}
      breadcrumb={readOnly ? 'Ruang Kerja' : 'Operasional'}
    >
      <div className="flex flex-col gap-6">
        <TaskKpiGrid
          loading={ctrl.loading}
          hasLoadedOnce={ctrl.hasLoadedOnce}
          summary={ctrl.summary}
        />

        {ctrl.viewMode === 'list' ? (
          <DataTable
            title={readOnly ? 'Katalog Tugas Tim' : 'Rencana Tugas'}
            countLabel="tugas"
            columns={columns}
            data={ctrl.tasks}
            loading={ctrl.loading}
            error={ctrl.errorMsg}
            onRetry={ctrl.loadAllData}
            searchable
            searchValue={ctrl.search}
            onSearchChange={ctrl.setSearch}
            searchPlaceholder="Cari judul tugas, deskripsi, atau departemen..."
            pageSize={10}
            onRowClick={ctrl.openDetailSheet}
            emptyTitle={
              ctrl.hasActiveFilters ? 'Tidak ada tugas yang sesuai filter' : 'Belum ada data tugas'
            }
            emptyDescription={
              ctrl.hasActiveFilters
                ? 'Ubah kata kunci pencarian atau setel ulang filter untuk melihat katalog tugas.'
                : 'Tambahkan tugas pertama lengkap dengan estimasi waktu, prioritas, dan tenggat.'
            }
            emptyAction={emptyAction}
            filterSlot={filterControls}
            actionsSlot={
              <div className="flex flex-wrap items-center gap-2">
                {viewSwitcher}
                {primaryCreateButton}
              </div>
            }
          />
        ) : (
          <TaskBoardSection
            tasks={ctrl.tasks}
            loading={ctrl.loading}
            errorMsg={ctrl.errorMsg}
            onRetry={ctrl.loadAllData}
            readOnly={readOnly}
            movingTaskId={ctrl.movingTaskId}
            onMoveStatus={ctrl.handleMoveTaskStatus}
            onCardClick={ctrl.openDetailSheet}
            search={ctrl.search}
            onSearchChange={ctrl.setSearch}
            hasActiveFilters={ctrl.hasActiveFilters}
            viewSwitcher={viewSwitcher}
            primaryCreateButton={primaryCreateButton}
            filterControls={filterControls}
            emptyAction={emptyAction}
          />
        )}
      </div>

      <TaskDetailSheet
        open={ctrl.detailSheetOpen}
        onOpenChange={ctrl.setDetailSheetOpen}
        task={ctrl.selectedTask}
        loading={ctrl.detailLoading}
        readOnly={readOnly}
        onEdit={ctrl.openEditSheet}
      />

      <TaskFormSheet
        open={ctrl.formSheetOpen}
        onOpenChange={ctrl.setFormSheetOpen}
        editingTask={ctrl.editingTask}
        form={ctrl.form}
        setForm={ctrl.setForm}
        formError={ctrl.formError}
        submitting={ctrl.submitting}
        departments={ctrl.departments}
        onSubmit={ctrl.handleSubmit}
      />

      <TaskDeleteDialog
        task={ctrl.deletingTask}
        loading={ctrl.deleteLoading}
        onCancel={() => ctrl.setDeletingTask(null)}
        onConfirm={ctrl.handleConfirmDelete}
      />
    </AppShell>
  );
}
