import { useMemo } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/workbalance';
import { useAuth } from '@/context/AuthContext';
import { createWorkLogColumns } from '@/features/workLogs/workLogColumns';
import WorkLogDeleteDialog from '@/features/workLogs/WorkLogDeleteDialog';
import WorkLogDetailSheet from '@/features/workLogs/WorkLogDetailSheet';
import WorkLogFilters from '@/features/workLogs/WorkLogFilters';
import WorkLogFormSheet from '@/features/workLogs/WorkLogFormSheet';
import WorkLogKpiGrid from '@/features/workLogs/WorkLogKpiGrid';
import WorkLogRealizationPanel from '@/features/workLogs/WorkLogRealizationPanel';
import { useWorkLogsController } from '@/features/workLogs/useWorkLogsController';

export default function WorkLogsPage({ readOnly = false }) {
  const { user } = useAuth();
  const isEmployee = user?.role === 'employee';
  const ctrl = useWorkLogsController({ readOnly, user });

  const columns = useMemo(
    () =>
      createWorkLogColumns({
        isEmployee,
        readOnly,
        onEdit: ctrl.openEditSheet,
        onDelete: ctrl.setDeletingLog,
      }),
    [isEmployee, readOnly, ctrl.openEditSheet, ctrl.setDeletingLog]
  );

  const primaryCreateButton = !readOnly ? (
    <Button
      type="button"
      variant="default"
      size="sm"
      className="h-8 px-3"
      onClick={() => ctrl.openCreateSheet()}
    >
      <Plus data-icon="inline-start" className="size-4" />
      Catat Work Log
    </Button>
  ) : null;

  const filterControls = (
    <WorkLogFilters
      isEmployee={isEmployee}
      assignmentFilter={ctrl.assignmentFilter}
      onAssignmentFilterChange={ctrl.setAssignmentFilter}
      departmentFilter={ctrl.departmentFilter}
      onDepartmentFilterChange={ctrl.setDepartmentFilter}
      employeeFilter={ctrl.employeeFilter}
      onEmployeeFilterChange={ctrl.setEmployeeFilter}
      dateFrom={ctrl.dateFrom}
      onDateFromChange={ctrl.setDateFrom}
      dateTo={ctrl.dateTo}
      onDateToChange={ctrl.setDateTo}
      assignments={ctrl.assignments}
      departments={ctrl.departments}
      employees={ctrl.employees}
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
      title={isEmployee ? 'Log Jam Kerja Saya' : 'Log Jam Kerja'}
      breadcrumb={isEmployee ? 'Aktivitas Saya' : 'Operasional'}
    >
      <div className="flex flex-col gap-6">
        <WorkLogKpiGrid
          loading={ctrl.loading}
          hasLoadedOnce={ctrl.hasLoadedOnce}
          summary={ctrl.summary}
          isEmployee={isEmployee}
        />

        <WorkLogRealizationPanel
          assignments={ctrl.assignments}
          loading={ctrl.loading}
          isEmployee={isEmployee}
          readOnly={readOnly}
          onLogForAssignment={ctrl.openCreateSheet}
        />

        <DataTable
          title={isEmployee ? 'Riwayat Aktivitas Saya' : 'Riwayat Work Log'}
          countLabel="catatan"
          columns={columns}
          data={ctrl.workLogs}
          loading={ctrl.loading}
          error={ctrl.errorMsg}
          onRetry={ctrl.loadAllData}
          searchable
          searchValue={ctrl.search}
          onSearchChange={ctrl.setSearch}
          searchPlaceholder="Cari aktivitas, tugas, atau pegawai..."
          pageSize={10}
          onRowClick={ctrl.openDetailSheet}
          emptyTitle={
            ctrl.hasActiveFilters
              ? 'Tidak ada catatan yang sesuai filter'
              : 'Belum ada catatan work log'
          }
          emptyDescription={
            ctrl.hasActiveFilters
              ? 'Ubah kata kunci pencarian atau setel ulang filter untuk melihat riwayat log.'
              : 'Catat aktivitas dan jam kerja aktual harian Anda untuk memantau beban kerja.'
          }
          emptyAction={emptyAction}
          filterSlot={filterControls}
          actionsSlot={primaryCreateButton}
        />
      </div>

      <WorkLogDetailSheet
        open={ctrl.detailSheetOpen}
        onOpenChange={ctrl.setDetailSheetOpen}
        detailLog={ctrl.detailLog}
        loading={ctrl.detailLoading}
        readOnly={readOnly}
        onEdit={ctrl.openEditSheet}
      />

      <WorkLogFormSheet
        open={ctrl.formSheetOpen}
        onOpenChange={ctrl.setFormSheetOpen}
        editingLog={ctrl.editingLog}
        isAdmin={user?.role === 'admin'}
        form={ctrl.form}
        setForm={ctrl.setForm}
        formError={ctrl.formError}
        submitting={ctrl.submitting}
        employees={ctrl.employees}
        modalEligibleAssignments={ctrl.modalEligibleAssignments}
        selectedAssignmentDate={ctrl.selectedAssignmentDate}
        onSubmit={ctrl.handleSubmit}
      />

      <WorkLogDeleteDialog
        log={ctrl.deletingLog}
        loading={ctrl.deleteLoading}
        onCancel={() => ctrl.setDeletingLog(null)}
        onConfirm={ctrl.handleConfirmDelete}
      />
    </AppShell>
  );
}
