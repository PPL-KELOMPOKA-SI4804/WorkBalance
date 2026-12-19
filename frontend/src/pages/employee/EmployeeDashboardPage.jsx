import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  Briefcase,
  Building2,
  Clock,
  Plus,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DataTable,
  HeroBentoCard,
  IssueKeyChip,
  StatusBadge,
  WorkHoursBarChart,
} from '@/components/workbalance';
import { buildEmployeeAssignmentColumns } from '@/features/dashboard/employeeDashboardColumns';
import EmployeeSidebarCards from '@/features/dashboard/EmployeeSidebarCards';
import QuickWorkLogSheet from '@/features/dashboard/QuickWorkLogSheet';
import { useEmployeeDashboard } from '@/features/dashboard/useEmployeeDashboard';

export default function EmployeeDashboardPage() {
  const { user } = useAuth();
  const employee = user?.employee;
  const fullName = employee?.full_name || user?.email || 'Pegawai';
  const firstName = fullName.trim().split(/\s+/)[0];
  const state = useEmployeeDashboard({ employee });
  const assignmentColumns = useMemo(() => buildEmployeeAssignmentColumns(), []);

  return (
    <AppShell
      title="Beranda"
      pageTitle={`Halo, ${firstName}`}
      breadcrumb="Ruang Kerja"
      headerExtra={<StatusBadge status="active" />}
      description={`${employee?.position?.title || 'Pegawai'} · ${employee?.department?.name || '-'}`}
      actions={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          <IssueKeyChip code={employee?.employee_code} icon={Building2} />
          <div className="inline-flex items-center gap-1.5">
            <Briefcase aria-hidden="true" className="size-3.5 text-muted-foreground" />
            <span>{employee?.employment_type?.name || 'Tetap'}</span>
          </div>
          <div className="inline-flex items-center gap-1.5 tabular-nums">
            <Clock aria-hidden="true" className="size-3.5 text-muted-foreground" />
            <span>
              {state.workDaysPerWeek} hari · {state.normalWeeklyHours}j/minggu
            </span>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {state.errorMsg && (
          <div className="flex flex-col items-start justify-between gap-3 rounded-[8px] border border-danger-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)] sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 size-5 shrink-0 text-danger" />
              <div className="flex flex-col gap-0.5">
                <p className="text-sm font-semibold text-foreground">Gagal memuat beranda</p>
                <p className="text-xs text-muted-foreground">{state.errorMsg}</p>
              </div>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={state.loadWorkspace}>
              Coba Lagi
            </Button>
          </div>
        )}

        {state.loading && !state.riskRow && state.workLogs.length === 0 ? (
          <Skeleton className="h-[340px] w-full rounded-[8px]" />
        ) : (
          <HeroBentoCard
            metrics={state.heroMetrics}
            chartTitle="Jam Kerja 7 Hari Terakhir"
            chartSubtitle={`Garis batas ${state.dailyLimit} jam/hari (PP 35/2021)`}
            chartLegend={
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[var(--ds-chart-brand)]" />
                  Normal
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[var(--ds-chart-orange-bold)]" />
                  Lembur
                </span>
              </>
            }
            chartActions={
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => state.openQuickLogSheet(null)}
              >
                <Plus data-icon="inline-start" />
                Catat Log
              </Button>
            }
          >
            {state.loading ? (
              <Skeleton className="h-60 w-full rounded-[6px]" />
            ) : (
              <WorkHoursBarChart
                data={state.dailyChartData}
                dailyLimit={state.dailyLimit}
                heightClass="h-60"
              />
            )}
          </HeroBentoCard>
        )}

        <section className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <DataTable
              title="Penugasan Aktif"
              countLabel="tugas"
              columns={assignmentColumns}
              data={state.activeAssignments}
              loading={state.loading}
              searchable={true}
              searchPlaceholder="Cari tugas..."
              pageSize={6}
              onRowClick={(row) => state.openQuickLogSheet(row)}
              emptyTitle="Tidak ada penugasan aktif"
              emptyDescription="Semua penugasan selesai atau belum ada tugas baru."
              actionsSlot={
                <Button variant="outline" size="sm" asChild>
                  <Link to="/employee/task-assignments">
                    Semua
                    <ArrowUpRight data-icon="inline-end" />
                  </Link>
                </Button>
              }
            />
          </div>

          <EmployeeSidebarCards
            loading={state.loading}
            riskRow={state.riskRow}
            subIndicators={state.subIndicators}
          />
        </section>
      </div>

      <QuickWorkLogSheet
        open={state.logSheetOpen}
        onOpenChange={state.setLogSheetOpen}
        submitting={state.logSubmitting}
        errorMsg={state.logFormError}
        form={state.logForm}
        onFormChange={state.setLogForm}
        activeAssignments={state.activeAssignments}
        onSubmit={state.handleQuickLogSubmit}
      />
    </AppShell>
  );
}
