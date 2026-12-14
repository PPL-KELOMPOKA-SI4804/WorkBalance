import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Download,
  FileCheck2,
  Lock,
  Printer,
  RotateCcw,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { formatDateTime, formatMonth, toISODateLocal } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { reportService } from '@/services/reportService';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  DataTable,
  IssueKeyChip,
  KpiStatCard,
  MonthPicker,
  StatusBadge,
} from '@/components/workbalance';

const ALL_VALUE = '__all__';

export default function WorkConditionReportsPage() {
  const defaultPeriod = useMemo(() => toISODateLocal().slice(0, 7), []);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [downloadingCsv, setDownloadingCsv] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [report, setReport] = useState(null);

  // Report Builder Controls
  const [periodMonth, setPeriodMonth] = useState(defaultPeriod);
  const [departmentId, setDepartmentId] = useState('');
  const [includeEmployeeRisks, setIncludeEmployeeRisks] = useState(true);
  const [includeSafetySummary, setIncludeSafetySummary] = useState(true);
  const [includeCompetencySummary, setIncludeCompetencySummary] = useState(true);
  const [notes, setNotes] = useState('');

  const buildPayload = useCallback(
    () => ({
      period_month: periodMonth || defaultPeriod,
      department_id: departmentId ? Number(departmentId) : undefined,
      include_employee_risks: includeEmployeeRisks,
      include_safety_summary: includeSafetySummary,
      include_competency_summary: includeCompetencySummary,
      notes: notes.trim() || undefined,
    }),
    [
      periodMonth,
      defaultPeriod,
      departmentId,
      includeEmployeeRisks,
      includeSafetySummary,
      includeCompetencySummary,
      notes,
    ]
  );

  const loadPreview = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    try {
      const data = await reportService.getWorkConditionReport({
        period_month: periodMonth || defaultPeriod,
        department_id: departmentId,
        include_employee_risks: includeEmployeeRisks ? 1 : 0,
        include_safety_summary: includeSafetySummary ? 1 : 0,
        include_competency_summary: includeCompetencySummary ? 1 : 0,
      });
      setReport(data);
    } catch (err) {
      if (!silent) {
        setErrorMsg(
          extractApiError(err, 'Gagal memuat pratinjau laporan kondisi kerja.').message
        );
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [
    periodMonth,
    defaultPeriod,
    departmentId,
    includeEmployeeRisks,
    includeSafetySummary,
    includeCompetencySummary,
  ]);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  useRefetchOnFocus(() => loadPreview({ silent: true }));

  const handleGenerateReport = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setErrorMsg('');

    try {
      const data = await reportService.generateWorkConditionReport(buildPayload());
      setReport(data);
      markWorkspaceMutated('reports');
      toast.success('Laporan evaluasi kondisi kerja periodik berhasil disusun.');
    } catch (err) {
      const msg = extractApiError(err, 'Gagal menyusun laporan kondisi kerja.').message;
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadCsv = async () => {
    setDownloadingCsv(true);

    try {
      const filename = await reportService.downloadWorkConditionCsv(buildPayload());
      toast.success(`Berkas ${filename} berhasil diunduh.`);
    } catch (err) {
      toast.error(
        extractApiError(err, 'Gagal mengunduh berkas CSV laporan kondisi kerja.').message
      );
    } finally {
      setDownloadingCsv(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const resetBuilder = () => {
    setPeriodMonth(defaultPeriod);
    setDepartmentId('');
    setIncludeEmployeeRisks(true);
    setIncludeSafetySummary(true);
    setIncludeCompetencySummary(true);
    setNotes('');
  };

  const meta = report?.meta || {};
  const exec = report?.executive_summary || {};
  const departmentSummaries = report?.department_summaries || [];
  const workloadRiskHighlights = report?.workload_risk_highlights || [];
  const safetySummary = report?.safety_summary;
  const competencySummary = report?.competency_summary;
  const departments = report?.departments || [];

  const departmentColumns = useMemo(
    () => [
      {
        accessorFn: (row) => row.name || '-',
        id: 'department',
        header: 'Departemen',
        size: 210,
        minSize: 150,
        maxSize: 340,
        cell: ({ row }) => {
          const item = row.original;
          const label = item.code ? `${item.code} · ${item.name}` : item.name;
          return (
            <div className="flex min-w-0 items-center gap-2" title={label}>
              {item.code && <IssueKeyChip code={item.code} size="sm" />}
              <span className="min-w-0 truncate text-xs font-medium text-foreground">
                {item.name || '-'}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: 'active_employees_count',
        header: 'Pegawai',
        size: 95,
        minSize: 80,
        maxSize: 130,
        cell: ({ row }) => (
          <span className="block truncate text-xs font-medium text-foreground tabular-nums">
            {row.original.active_employees_count ?? 0} aktif
          </span>
        ),
      },
      {
        accessorKey: 'decent_work_score',
        header: 'Decent Work',
        size: 115,
        minSize: 95,
        maxSize: 160,
        cell: ({ row }) => (
          <span className="block truncate text-xs font-semibold text-foreground tabular-nums">
            {Number(row.original.decent_work_score || 0).toFixed(1)}
          </span>
        ),
      },
      {
        accessorKey: 'dim_workload_score',
        header: 'Beban Kerja',
        size: 110,
        minSize: 95,
        maxSize: 150,
        cell: ({ row }) => (
          <span className="block truncate text-xs text-muted-foreground tabular-nums">
            {Number(row.original.dim_workload_score || 0).toFixed(1)}
          </span>
        ),
      },
      {
        accessorKey: 'dim_wlb_score',
        header: 'WLB (NFR-02)',
        size: 115,
        minSize: 95,
        maxSize: 160,
        cell: ({ row }) => (
          <span className="block truncate text-xs text-muted-foreground tabular-nums">
            {Number(row.original.dim_wlb_score || 0).toFixed(1)}
          </span>
        ),
      },
      {
        accessorKey: 'dim_compensation_score',
        header: 'Kompensasi',
        size: 110,
        minSize: 95,
        maxSize: 150,
        cell: ({ row }) => (
          <span className="block truncate text-xs text-muted-foreground tabular-nums">
            {Number(row.original.dim_compensation_score || 0).toFixed(1)}
          </span>
        ),
      },
      {
        accessorKey: 'dim_safety_score',
        header: 'Skor K3',
        size: 95,
        minSize: 85,
        maxSize: 140,
        cell: ({ row }) => (
          <span className="block truncate text-xs text-muted-foreground tabular-nums">
            {Number(row.original.dim_safety_score || 0).toFixed(1)}
          </span>
        ),
      },
      {
        accessorKey: 'dim_voice_score',
        header: 'Suara Pekerja',
        size: 115,
        minSize: 95,
        maxSize: 160,
        cell: ({ row }) => (
          <span className="block truncate text-xs text-muted-foreground tabular-nums">
            {Number(row.original.dim_voice_score || 0).toFixed(1)}
          </span>
        ),
      },
      {
        accessorKey: 'dim_competency_score',
        header: 'Kompetensi',
        size: 110,
        minSize: 95,
        maxSize: 150,
        cell: ({ row }) => (
          <span className="block truncate text-xs text-muted-foreground tabular-nums">
            {Number(row.original.dim_competency_score || 0).toFixed(1)}
          </span>
        ),
      },
      {
        accessorKey: 'avg_workload_risk',
        header: 'Workload Risk',
        size: 120,
        minSize: 100,
        maxSize: 160,
        cell: ({ row }) => (
          <span className="block truncate text-xs font-medium text-foreground tabular-nums">
            {Number(row.original.avg_workload_risk || 0).toFixed(1)}
          </span>
        ),
      },
      {
        accessorKey: 'status_category',
        header: 'Status',
        size: 145,
        minSize: 120,
        maxSize: 200,
        cell: ({ row }) => <StatusBadge status={row.original.status_category} />,
      },
    ],
    []
  );

  const riskHighlightColumns = useMemo(
    () => [
      {
        accessorKey: 'full_name',
        header: 'Pegawai',
        size: 210,
        minSize: 150,
        maxSize: 320,
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col items-start gap-0.5">
            <span className="max-w-full truncate text-xs font-medium text-foreground">
              {row.original.full_name}
            </span>
            {row.original.employee_code && (
              <IssueKeyChip code={row.original.employee_code} size="sm" />
            )}
          </div>
        ),
      },
      {
        accessorKey: 'department_name',
        header: 'Departemen',
        size: 185,
        minSize: 130,
        maxSize: 280,
        cell: ({ row }) => (
          <div className="flex min-w-0 items-center gap-1.5">
            {row.original.department_code && (
              <IssueKeyChip code={row.original.department_code} size="sm" />
            )}
            <span className="truncate text-xs text-foreground">
              {row.original.department_name}
            </span>
          </div>
        ),
      },
      {
        accessorKey: 'final_score',
        header: 'Skor Risiko',
        size: 115,
        minSize: 95,
        maxSize: 160,
        cell: ({ row }) => (
          <span className="block truncate text-xs font-semibold text-foreground tabular-nums">
            {Number(row.original.final_score || 0).toFixed(1)}
          </span>
        ),
      },
      {
        accessorKey: 'risk_category',
        header: 'Kategori',
        size: 145,
        minSize: 115,
        maxSize: 195,
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={row.original.risk_category} />
            {row.original.is_overridden && (
              <StatusBadge status="override" label="PP 35" appearance="bold" />
            )}
          </div>
        ),
      },
      {
        accessorKey: 'recommendation_note',
        header: 'Arah Tindak Lanjut',
        size: 280,
        minSize: 170,
        maxSize: 440,
        cell: ({ row }) => (
          <span
            className="block truncate text-xs text-muted-foreground"
            title={row.original.recommendation_note}
          >
            {row.original.recommendation_note}
          </span>
        ),
      },
    ],
    []
  );

  const dwScore = Number(exec.avg_decent_work_score || 0);
  const riskScore = Number(exec.avg_workload_risk_score || 0);
  const safetyScore = Number(exec.safety_score ?? 100);

  return (
    <AppShell
      title="Laporan Kondisi Kerja"
      breadcrumb="Analitik"
      headerExtra={
        <Badge variant="outline" className="hidden gap-1.5 text-xs font-normal sm:inline-flex">
          <Lock className="size-3 text-primary" />
          <span>NFR-02 · Agregat departemen</span>
        </Badge>
      }
    >
      <div className="flex flex-col gap-6">
        {/* Report Builder Controls */}
        <form
          onSubmit={handleGenerateReport}
          className="flex flex-col gap-4 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)] print:hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
                Penyusunan &amp; Ekspor Laporan Periodik
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Pilih periode bulan, cakupan departemen, serta bagian laporan sebelum menyusun
                atau mengunduh CSV / cetak PDF.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetBuilder}
              >
                <RotateCcw className="size-4" data-icon="inline-start" />
                Reset
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrintPdf}
                disabled={loading || !report}
              >
                <Printer className="size-4" data-icon="inline-start" />
                Cetak / PDF
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadCsv}
                disabled={loading || downloadingCsv}
              >
                {downloadingCsv ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <Download className="size-4" data-icon="inline-start" />
                )}
                {downloadingCsv ? 'Mengunduh...' : 'Unduh CSV'}
              </Button>

              <Button
                type="submit"
                variant="default"
                size="sm"
                disabled={loading || generating}
              >
                {generating ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <FileCheck2 className="size-4" data-icon="inline-start" />
                )}
                {generating ? 'Menyusun...' : 'Susun Laporan'}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rpt-period-month" className="text-xs font-semibold">
                Periode Bulan
              </Label>
              <MonthPicker
                id="rpt-period-month"
                size="sm"
                ariaLabel="Periode Bulan Laporan"
                value={periodMonth}
                onChange={(val) => setPeriodMonth(val || defaultPeriod)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rpt-department" className="text-xs font-semibold">
                Cakupan Departemen
              </Label>
              <Select
                name="department_id"
                value={departmentId || ALL_VALUE}
                onValueChange={(val) => setDepartmentId(val === ALL_VALUE ? '' : val)}
              >
                <SelectTrigger
                  id="rpt-department"
                  size="sm"
                  className="h-8 w-full rounded-[6px] text-xs"
                >
                  <SelectValue placeholder="Seluruh Departemen" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={ALL_VALUE}>Seluruh Departemen</SelectItem>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={String(dept.id)}>
                        <span className="inline-flex items-center gap-2">
                          <span className="font-mono text-xs text-muted-foreground">
                            {dept.code}
                          </span>
                          <span>{dept.name}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rpt-notes" className="text-xs font-semibold">
                Catatan Eksekutif (Opsional)
              </Label>
              <Textarea
                id="rpt-notes"
                rows={1}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan fokus evaluasi atau arahan tindak lanjut..."
                className="min-h-8 rounded-[6px] text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] px-4 py-2.5">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
              <Switch
                checked={includeEmployeeRisks}
                onCheckedChange={setIncludeEmployeeRisks}
              />
              <span>Sertakan Sorotan Risiko Pegawai</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
              <Switch
                checked={includeSafetySummary}
                onCheckedChange={setIncludeSafetySummary}
              />
              <span>Sertakan Ringkasan K3</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
              <Switch
                checked={includeCompetencySummary}
                onCheckedChange={setIncludeCompetencySummary}
              />
              <span>Sertakan Ringkasan Kompetensi</span>
            </label>
          </div>
        </form>

        {/* Error State */}
        {errorMsg && !loading && (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-4 rounded-[8px] border border-danger-border bg-danger-subtle p-5 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 size-5 shrink-0 text-danger" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Gagal Menyusun Laporan Kondisi Kerja
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">{errorMsg}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={loadPreview}>
              <RotateCcw className="size-4" data-icon="inline-start" />
              Coba Lagi
            </Button>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading ? (
          <div className="flex flex-col gap-6">
            <Skeleton className="h-28 rounded-[8px]" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="h-32 rounded-[8px]" />
              ))}
            </div>
            <Skeleton className="h-72 rounded-[8px]" />
          </div>
        ) : report ? (
          <>
            {/* Report Header Card */}
            <section className="flex flex-col gap-3 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {meta.report_code && (
                      <IssueKeyChip code={meta.report_code} tone="info" />
                    )}
                    <Badge variant="secondary" className="text-xs font-normal">
                      {meta.scope_label}
                    </Badge>
                  </div>
                  <h2 className="mt-1 font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">
                    {meta.title}
                  </h2>
                  <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3.5" />
                      Periode {meta.period_month ? formatMonth(meta.period_month) : '-'}
                    </span>
                    <span>·</span>
                    <span>Disusun oleh {meta.generated_by?.name || '-'}</span>
                    <span>·</span>
                    <span>{formatDateTime(meta.generated_at)}</span>
                  </p>
                </div>

                <StatusBadge status={exec.decent_work_status} />
              </div>

              {meta.notes && (
                <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-xs text-foreground">
                  <span className="font-semibold">Catatan Eksekutif: </span>
                  <span>{meta.notes}</span>
                </div>
              )}
            </section>

            {/* Row 1: 4 Executive Summary KPI Cards */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiStatCard
                label="Decent Work Score"
                value={dwScore.toFixed(1)}
                status={exec.decent_work_status}
                hint={`${exec.departments_count ?? 0} departemen · ${
                  exec.active_employees_count ?? 0
                } pegawai aktif`}
              />

              <KpiStatCard
                label="Rata-Rata Workload Risk"
                value={riskScore.toFixed(1)}
                status={exec.workload_risk_category}
                hint={`${exec.high_risk_employees_count ?? 0} risiko tinggi · ${
                  exec.overridden_employees_count ?? 0
                } override PP 35`}
              />

              <KpiStatCard
                label="Skor K3 & Resolusi Isu"
                value={safetyScore.toFixed(1)}
                statusTone={safetyScore >= 75 ? 'success' : 'warning'}
                statusLabel={`${exec.safety_incidents_total ?? 0} insiden · ${
                  exec.workplace_issues_resolution_rate ?? 100
                }% isu selesai`}
              />

              <KpiStatCard
                label="Survei & Kompetensi"
                value={`${Number(exec.survey_participation_rate || 0).toFixed(1)}%`}
                statusTone="info"
                statusLabel={`WLB ${Number(exec.avg_work_life_balance_score || 0).toFixed(
                  1
                )}/5 · ${Number(exec.competency_target_achievement_rate || 0).toFixed(
                  1
                )}% target kompetensi`}
              />
            </section>

            {/* Department Evaluation Matrix */}
            <DataTable
              title="Evaluasi Kondisi Kerja per Departemen"
              countLabel="departemen"
              columns={departmentColumns}
              data={departmentSummaries}
              loading={false}
              pageSize={10}
              emptyTitle="Belum ada data evaluasi departemen"
              emptyDescription="Tidak ditemukan data departemen aktif pada cakupan laporan yang dipilih."
            />

            {/* Optional Section: Employee Workload Risk Highlights */}
            {includeEmployeeRisks && (
              <DataTable
                title="Sorotan Risiko Beban Kerja Pegawai"
                countLabel="pegawai"
                columns={riskHighlightColumns}
                data={workloadRiskHighlights}
                loading={false}
                pageSize={8}
                emptyTitle="Belum ada catatan Workload Risk periode ini"
                emptyDescription="Jalankan Hitung Ulang pada halaman Risiko Beban Kerja untuk menampilkan rincian risiko individu."
              />
            )}

            {/* Optional Sections: Safety & Competency Summaries */}
            {(safetySummary || competencySummary) && (
              <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {safetySummary && (
                  <div className="flex flex-col gap-4 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="size-4 text-[var(--ds-icon-brand)]" />
                        <h3 className="font-heading text-sm font-semibold text-foreground">
                          Ringkasan Keselamatan Kerja (K3)
                        </h3>
                      </div>
                      <span className="text-sm font-bold text-foreground tabular-nums">
                        {Number(safetySummary.safety_score ?? 100).toFixed(1)} / 100
                      </span>
                    </div>

                    <Progress
                      value={Math.min(100, Math.max(0, Number(safetySummary.safety_score ?? 100)))}
                      className="h-2"
                    />

                    <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                      <div>
                        <dt className="text-muted-foreground">Total Insiden</dt>
                        <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                          {safetySummary.total ?? 0}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Insiden Berat</dt>
                        <dd className="mt-0.5 font-semibold text-danger tabular-nums">
                          {safetySummary.severe_count ?? 0}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Investigasi</dt>
                        <dd className="mt-0.5 font-semibold text-warning tabular-nums">
                          {safetySummary.investigating ?? 0}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Tingkat Selesai</dt>
                        <dd className="mt-0.5 font-semibold text-success tabular-nums">
                          {Number(safetySummary.resolution_rate ?? 100).toFixed(1)}%
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}

                {competencySummary && (
                  <div className="flex flex-col gap-4 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Target className="size-4 text-[var(--ds-icon-brand)]" />
                        <h3 className="font-heading text-sm font-semibold text-foreground">
                          Ringkasan Kompetensi &amp; Pelatihan
                        </h3>
                      </div>
                      <span className="text-sm font-bold text-foreground tabular-nums">
                        {Number(competencySummary.target_achievement_rate ?? 0).toFixed(1)}%
                      </span>
                    </div>

                    <Progress
                      value={Math.min(
                        100,
                        Math.max(0, Number(competencySummary.target_achievement_rate ?? 0))
                      )}
                      className="h-2"
                    />

                    <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                      <div>
                        <dt className="text-muted-foreground">Total Penilaian</dt>
                        <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                          {competencySummary.total_assessments ?? 0}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Capai Target</dt>
                        <dd className="mt-0.5 font-semibold text-success tabular-nums">
                          {competencySummary.met_count ?? 0}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Perlu Pelatihan</dt>
                        <dd className="mt-0.5 font-semibold text-warning tabular-nums">
                          {competencySummary.below_target_count ?? 0}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Cakupan Terlatih</dt>
                        <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                          {Number(competencySummary.training_coverage_rate ?? 0).toFixed(1)}%
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              </section>
            )}

            {/* Governance & NFR-02 Privacy Notice */}
            <footer className="flex flex-col gap-1.5 rounded-[8px] border border-border bg-[var(--ds-surface-sunken)] p-4 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">{meta.privacy_notice}</p>
              <p>{meta.disclaimer}</p>
            </footer>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
