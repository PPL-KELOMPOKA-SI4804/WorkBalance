import { useMemo } from 'react';
import { Columns3, List, Plus, RotateCcw } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { DataTable } from '@/components/workbalance';
import { useAuth } from '@/context/AuthContext';
import TaskAssignmentBoardSection from '@/features/taskAssignments/TaskAssignmentBoardSection';
import { createTaskAssignmentColumns } from '@/features/taskAssignments/taskAssignmentColumns';
import TaskAssignmentDeleteDialog from '@/features/taskAssignments/TaskAssignmentDeleteDialog';
import TaskAssignmentDetailSheet from '@/features/taskAssignments/TaskAssignmentDetailSheet';
import TaskAssignmentFilters from '@/features/taskAssignments/TaskAssignmentFilters';
import TaskAssignmentFormSheet from '@/features/taskAssignments/TaskAssignmentFormSheet';
import TaskAssignmentKpiGrid from '@/features/taskAssignments/TaskAssignmentKpiGrid';
import { useTaskAssignmentsController } from '@/features/taskAssignments/useTaskAssignmentsController';

export default function TaskAssignmentsPage({ readOnly = false }) {
  const { user } = useAuth();
  const isEmployee = user?.role === 'employee';
  const ctrl = useTaskAssignmentsController({ readOnly });

  const columns = useMemo(
    () =>
      createTaskAssignmentColumns({
        isEmployee,
        readOnly,
        onEdit: ctrl.openEditSheet,
        onDelete: ctrl.setDeletingAssignment,
      }),
    [isEmployee, readOnly, ctrl.openEditSheet, ctrl.setDeletingAssignment]
  );

  const viewSwitcher = (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      spacing={0}
      aria-label="Pilih tampilan penugasan"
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
      Tetapkan Tugas
    </Button>
  ) : null;

  const filterControls = (
    <TaskAssignmentFilters
      readOnly={readOnly}
      statusFilter={ctrl.statusFilter}
      onStatusFilterChange={ctrl.setStatusFilter}
      employeeFilter={ctrl.employeeFilter}
      onEmployeeFilterChange={ctrl.setEmployeeFilter}
      departmentFilter={ctrl.departmentFilter}
      onDepartmentFilterChange={ctrl.setDepartmentFilter}
      deadlineFilter={ctrl.deadlineFilter}
      onDeadlineFilterChange={ctrl.setDeadlineFilter}
      employees={ctrl.employees}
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
      title={readOnly ? 'Penugasan Saya' : 'Penugasan Tugas'}
      breadcrumb={readOnly ? 'Ruang Kerja' : 'Operasional'}
    >
      <div className="flex flex-col gap-6">
        <TaskAssignmentKpiGrid
          loading={ctrl.loading}
          hasLoadedOnce={ctrl.hasLoadedOnce}
          summary={ctrl.summary}
          readOnly={readOnly}
        />

        {ctrl.viewMode === 'list' ? (
          <DataTable
            title={readOnly ? 'Daftar Penugasan Saya' : 'Daftar Penugasan'}
            countLabel="penugasan"
            columns={columns}
            data={ctrl.assignments}
            loading={ctrl.loading}
            error={ctrl.errorMsg}
            onRetry={ctrl.loadAllData}
            searchable
            searchValue={ctrl.search}
            onSearchChange={ctrl.setSearch}
            searchPlaceholder="Cari judul tugas, pegawai, atau departemen..."
            pageSize={10}
            onRowClick={ctrl.openDetailSheet}
            emptyTitle={
              ctrl.hasActiveFilters
                ? 'Tidak ada penugasan yang sesuai filter'
                : 'Belum ada penugasan pekerjaan'
            }
            emptyDescription={
              ctrl.hasActiveFilters
                ? 'Ubah kata kunci pencarian atau setel ulang filter untuk melihat daftar penugasan.'
                : readOnly
                  ? 'Belum ada tugas yang ditetapkan kepada Anda pada periode ini.'
                  : 'Tetapkan tugas kepada pegawai lengkap dengan tenggat waktu untuk memulai distribusi beban kerja.'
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
          <TaskAssignmentBoardSection
            assignments={ctrl.assignments}
            loading={ctrl.loading}
            errorMsg={ctrl.errorMsg}
            onRetry={ctrl.loadAllData}
            readOnly={readOnly}
            isEmployee={isEmployee}
            movingAssignmentId={ctrl.movingAssignmentId}
            onMoveStatus={ctrl.handleMoveAssignmentStatus}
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

      <TaskAssignmentDetailSheet
        open={ctrl.detailSheetOpen}
        onOpenChange={ctrl.setDetailSheetOpen}
        assignment={ctrl.selectedAssignment}
        loading={ctrl.detailLoading}
        readOnly={readOnly}
        onEdit={ctrl.openEditSheet}
      />

      <TaskAssignmentFormSheet
        open={ctrl.formSheetOpen}
        onOpenChange={ctrl.setFormSheetOpen}
        editingAssignment={ctrl.editingAssignment}
        form={ctrl.form}
        setForm={ctrl.setForm}
        formError={ctrl.formError}
        submitting={ctrl.submitting}
        taskOptions={ctrl.taskOptions}
        employeeOptions={ctrl.employeeOptions}
        onTaskSelectChange={ctrl.handleTaskSelectChange}
        onSubmit={ctrl.handleSubmit}
      />

      <TaskAssignmentDeleteDialog
        assignment={ctrl.deletingAssignment}
        loading={ctrl.deleteLoading}
        onCancel={() => ctrl.setDeletingAssignment(null)}
        onConfirm={ctrl.handleConfirmDelete}
      />
    </AppShell>
  );
}
