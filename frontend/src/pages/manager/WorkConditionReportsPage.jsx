import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Lock, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { toISODateLocal } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { reportService } from '@/services/reportService';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { DataTable } from '@/components/workbalance';
import { ReportBuilderForm } from '@/features/reports/ReportBuilderForm';
import {
  buildDepartmentSummaryColumns,
  buildRiskHighlightColumns,
} from '@/features/reports/reportColumns';
import { ReportDomainSummaries } from '@/features/reports/ReportDomainSummaries';
import { ReportExecutiveHeader } from '@/features/reports/ReportExecutiveHeader';
import { ReportPreviewEditDialog } from '@/features/reports/ReportPreviewEditDialog';

export default function WorkConditionReportsPage() {
  const [searchParams] = useSearchParams();
  const defaultPeriod = useMemo(() => toISODateLocal().slice(0, 7), []);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [downloadingCsv, setDownloadingCsv] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [report, setReport] = useState(null);
  const [printedAt, setPrintedAt] = useState(() => new Date().toISOString());
  const [previewOpen, setPreviewOpen] = useState(false);

  const [periodMonth, setPeriodMonth] = useState(
    () => searchParams.get('period_month') || defaultPeriod
  );
  const [departmentId, setDepartmentId] = useState(
    () => searchParams.get('department_id') || ''
  );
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

  const handleGenerateReport = useCallback(
    async (e) => {
      e.preventDefault();
      setGenerating(true);
      setErrorMsg('');

      try {
        const data = await reportService.generateWorkConditionReport(buildPayload());
        setReport(data);
        setPrintedAt(new Date().toISOString());
        setPreviewOpen(true);
        markWorkspaceMutated('reports');
        toast.success('Laporan evaluasi kondisi kerja periodik berhasil disusun.');
      } catch (err) {
        const msg = extractApiError(err, 'Gagal menyusun laporan kondisi kerja.').message;
        setErrorMsg(msg);
        toast.error(msg);
      } finally {
        setGenerating(false);
      }
    },
    [buildPayload]
  );

  const handleSaveReportEdits = useCallback((edits, options) => {
    setNotes(edits.notes || '');
    setReport((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        meta: {
          ...prev.meta,
          title: edits.title,
          notes: edits.notes || null,
          disclaimer: edits.disclaimer,
        },
      };
    });
    if (!options?.silent) {
      toast.success('Perubahan paket laporan berhasil diterapkan.');
    }
  }, []);

  const handleDownloadCsv = useCallback(
    async (overrideNotes) => {
      setDownloadingCsv(true);

      try {
        const base = buildPayload();
        const payload =
          typeof overrideNotes === 'string'
            ? { ...base, notes: overrideNotes.trim() || undefined }
            : base;
        const filename = await reportService.downloadWorkConditionCsv(payload);
        toast.success(`Berkas ${filename} berhasil diunduh.`);
      } catch (err) {
        toast.error(
          extractApiError(err, 'Gagal mengunduh berkas CSV laporan kondisi kerja.').message
        );
      } finally {
        setDownloadingCsv(false);
      }
    },
    [buildPayload]
  );

  const handlePrintPdf = useCallback(() => {
    setPrintedAt(new Date().toISOString());
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        window.print();
      }, 80);
    });
  }, []);

  const resetBuilder = useCallback(() => {
    setPeriodMonth(defaultPeriod);
    setDepartmentId('');
    setIncludeEmployeeRisks(true);
    setIncludeSafetySummary(true);
    setIncludeCompetencySummary(true);
    setNotes('');
  }, [defaultPeriod]);

  const meta = report?.meta || {};
  const exec = report?.executive_summary || {};
  const departmentSummaries = report?.department_summaries || [];
  const workloadRiskHighlights = report?.workload_risk_highlights || [];
  const safetySummary = report?.safety_summary;
  const competencySummary = report?.competency_summary;
  const departments = report?.departments || [];

  const departmentColumns = useMemo(() => buildDepartmentSummaryColumns(), []);
  const riskHighlightColumns = useMemo(() => buildRiskHighlightColumns(), []);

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
        <ReportBuilderForm
          periodMonth={periodMonth}
          defaultPeriod={defaultPeriod}
          onPeriodMonthChange={setPeriodMonth}
          departmentId={departmentId}
          onDepartmentChange={setDepartmentId}
          departments={departments}
          notes={notes}
          onNotesChange={setNotes}
          includeEmployeeRisks={includeEmployeeRisks}
          onIncludeEmployeeRisksChange={setIncludeEmployeeRisks}
          includeSafetySummary={includeSafetySummary}
          onIncludeSafetySummaryChange={setIncludeSafetySummary}
          includeCompetencySummary={includeCompetencySummary}
          onIncludeCompetencySummaryChange={setIncludeCompetencySummary}
          loading={loading}
          generating={generating}
          downloadingCsv={downloadingCsv}
          hasReport={Boolean(report)}
          onSubmit={handleGenerateReport}
          onReset={resetBuilder}
          onPrintPdf={handlePrintPdf}
          onDownloadCsv={handleDownloadCsv}
        />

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
            <ReportExecutiveHeader meta={meta} exec={exec} printedAt={printedAt} />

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

            <ReportDomainSummaries
              safetySummary={safetySummary}
              competencySummary={competencySummary}
            />

            <footer className="flex flex-col gap-1.5 rounded-[8px] border border-border bg-[var(--ds-surface-sunken)] p-4 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">{meta.privacy_notice}</p>
              <p>{meta.disclaimer}</p>
            </footer>
          </>
        ) : null}
      </div>
      <ReportPreviewEditDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        report={report}
        printedAt={printedAt}
        includeEmployeeRisks={includeEmployeeRisks}
        downloadingCsv={downloadingCsv}
        onSaveEdits={handleSaveReportEdits}
        onDownloadCsv={handleDownloadCsv}
        onPrintAfterSave={handlePrintPdf}
      />
    </AppShell>
  );
}
