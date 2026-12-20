import { useEffect, useState } from 'react';
import { Calendar, Check, Download, FileEdit, Printer } from 'lucide-react';
import { formatDateTime, formatMonth, formatScore } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import {
  IssueKeyChip,
  KpiStatCard,
  StatusBadge,
} from '@/components/workbalance';
import { ReportDomainSummaries } from './ReportDomainSummaries';

export function ReportPreviewEditDialog({
  open,
  onOpenChange,
  report,
  printedAt,
  includeEmployeeRisks,
  downloadingCsv,
  onSaveEdits,
  onDownloadCsv,
  onPrintAfterSave,
}) {
  const meta = report?.meta || {};
  const exec = report?.executive_summary || {};
  const departmentSummaries = report?.department_summaries || [];
  const workloadRiskHighlights = report?.workload_risk_highlights || [];
  const safetySummary = report?.safety_summary;
  const competencySummary = report?.competency_summary;

  const [draftTitle, setDraftTitle] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftDisclaimer, setDraftDisclaimer] = useState('');

  useEffect(() => {
    if (open && report) {
      setDraftTitle(meta.title || 'Laporan Evaluasi Kondisi Kerja Periodik');
      setDraftNotes(meta.notes || '');
      setDraftDisclaimer(meta.disclaimer || '');
    }
  }, [open, report, meta.title, meta.notes, meta.disclaimer]);

  if (!report) {
    return null;
  }

  const dwScore = Number(exec.avg_decent_work_score || 0);
  const riskScore = Number(exec.avg_workload_risk_score || 0);
  const safetyScore = Number(exec.safety_score ?? 100);

  const collectEdits = () => ({
    title: draftTitle.trim() || meta.title || 'Laporan Evaluasi Kondisi Kerja Periodik',
    notes: draftNotes.trim(),
    disclaimer: draftDisclaimer.trim() || meta.disclaimer || '',
  });

  const handleSave = () => {
    onSaveEdits?.(collectEdits());
    onOpenChange(false);
  };

  const handlePrint = () => {
    const edits = collectEdits();
    onSaveEdits?.(edits, { silent: true });
    onOpenChange(false);
    onPrintAfterSave?.();
  };

  const handleCsv = () => {
    const edits = collectEdits();
    onSaveEdits?.(edits, { silent: true });
    onDownloadCsv?.(edits.notes);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl print:hidden">
        <DialogHeader className="border-b border-border bg-[var(--ds-surface)] px-6 py-4">
          <div className="flex items-center gap-2">
            <FileEdit className="size-4 text-[var(--ds-icon-brand)]" aria-hidden="true" />
            <DialogTitle className="font-heading text-base font-semibold">
              Susun &amp; Edit Paket Laporan Resmi
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Tinjau format dokumen siap cetak dan sesuaikan judul, catatan eksekutif, atau keterangan penutup sebelum menyimpan atau mencetak PDF.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto bg-[var(--ds-surface-sunken)] p-4 sm:p-6">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 rounded-[8px] border border-border bg-[var(--ds-surface)] p-5 shadow-[var(--ds-shadow-raised)] sm:p-7">
            {/* Official Document Header (Editable Title) */}
            <div className="flex flex-col gap-3 border-b border-border pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {meta.report_code && (
                    <IssueKeyChip code={meta.report_code} tone="info" />
                  )}
                  <Badge variant="secondary" className="text-xs font-normal">
                    {meta.scope_label || 'Seluruh Departemen'}
                  </Badge>
                </div>
                <StatusBadge status={exec.decent_work_status} />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="rpt-modal-title" className="text-xs font-medium text-muted-foreground">
                  Judul Dokumen Laporan
                </Label>
                <Input
                  id="rpt-modal-title"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="font-heading text-base font-semibold"
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="size-3.5" aria-hidden="true" />
                  Periode {meta.period_month ? formatMonth(meta.period_month) : '-'}
                </span>
                <span>·</span>
                <span>Departemen: {meta.scope_label || 'Seluruh Departemen'}</span>
                <span>·</span>
                <span>Disusun oleh {meta.generated_by?.name || '-'}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Printer className="size-3.5" aria-hidden="true" />
                  Tanggal Cetak: {formatDateTime(printedAt || meta.generated_at)}
                </span>
              </div>
            </div>

            {/* Editable Executive Notes */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rpt-modal-notes" className="text-xs font-semibold text-foreground">
                Catatan Eksekutif
              </Label>
              <Textarea
                id="rpt-modal-notes"
                rows={3}
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder="Tambahkan ringkasan temuan, keputusan rapat, atau tindak lanjut departemen..."
                className="text-xs"
              />
            </div>

            {/* Executive Summary KPIs */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <KpiStatCard
                label="Decent Work Score"
                value={dwScore.toFixed(1)}
                status={exec.decent_work_status}
                hint={`${exec.departments_count ?? 0} dept · ${exec.active_employees_count ?? 0} pegawai`}
              />
              <KpiStatCard
                label="Workload Risk"
                value={riskScore.toFixed(1)}
                status={exec.workload_risk_category}
                hint={`${exec.high_risk_employees_count ?? 0} tinggi · ${exec.overridden_employees_count ?? 0} override`}
              />
              <KpiStatCard
                label="Skor K3 & Isu"
                value={safetyScore.toFixed(1)}
                statusTone={safetyScore >= 75 ? 'success' : 'warning'}
                statusLabel={`${exec.safety_incidents_total ?? 0} insiden · ${exec.workplace_issues_resolution_rate ?? 100}% isu`}
              />
              <KpiStatCard
                label="Survei & Kompetensi"
                value={`${Number(exec.survey_participation_rate || 0).toFixed(1)}%`}
                statusTone="info"
                statusLabel={`WLB ${Number(exec.avg_work_life_balance_score || 0).toFixed(1)}/5 · ${Number(exec.competency_target_achievement_rate || 0).toFixed(1)}%`}
              />
            </div>

            {/* Department Summary Table (Print-style) */}
            <div className="flex flex-col gap-2">
              <h3 className="font-heading text-sm font-semibold text-foreground">
                Evaluasi Kondisi Kerja per Departemen ({departmentSummaries.length})
              </h3>
              <div className="overflow-x-auto rounded-[6px] border border-border">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-border bg-[var(--ds-surface-sunken)] text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Departemen</th>
                      <th className="px-3 py-2 text-right font-semibold">Pegawai</th>
                      <th className="px-3 py-2 text-right font-semibold">Decent Work</th>
                      <th className="px-3 py-2 text-right font-semibold">Workload Risk</th>
                      <th className="px-3 py-2 text-right font-semibold">K3</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {departmentSummaries.length > 0 ? (
                      departmentSummaries.map((dept) => (
                        <tr key={dept.department_id || dept.code}>
                          <td className="px-3 py-2 font-medium text-foreground">
                            <span className="mr-1.5 font-mono text-[11px] text-muted-foreground">
                              {dept.code}
                            </span>
                            {dept.name}
                          </td>
                          <td className="px-3 py-2 text-right">{dept.active_employees_count ?? 0}</td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {formatScore(dept.decent_work_score || 0, '0.0', 1)}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {formatScore(dept.avg_workload_risk_score || 0, '0.0', 1)}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {formatScore(dept.safety_score ?? 100, '0.0', 1)}
                          </td>
                          <td className="px-3 py-2">
                            <StatusBadge status={dept.status_category} />
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="px-3 py-4 text-center text-muted-foreground">
                          Belum ada data departemen pada cakupan periode ini.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Optional Employee Workload Risk Highlights */}
            {includeEmployeeRisks && workloadRiskHighlights.length > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="font-heading text-sm font-semibold text-foreground">
                  Sorotan Risiko Beban Kerja Pegawai ({workloadRiskHighlights.length})
                </h3>
                <div className="overflow-x-auto rounded-[6px] border border-border">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-border bg-[var(--ds-surface-sunken)] text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Pegawai</th>
                        <th className="px-3 py-2 font-semibold">Departemen</th>
                        <th className="px-3 py-2 text-right font-semibold">Skor Risiko</th>
                        <th className="px-3 py-2 font-semibold">Kategori</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border tabular-nums">
                      {workloadRiskHighlights.slice(0, 10).map((row, idx) => (
                        <tr key={row.employee_id || idx}>
                          <td className="px-3 py-2 font-medium text-foreground">
                            {row.employee_name || row.full_name || '-'}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground">
                            {row.department_name || '-'}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {formatScore(row.final_score || 0, '0.0', 1)}
                          </td>
                          <td className="px-3 py-2">
                            <StatusBadge status={row.risk_category} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Domain Summaries (K3 & Competency) */}
            <ReportDomainSummaries
              safetySummary={safetySummary}
              competencySummary={competencySummary}
            />

            {/* Privacy Notice & Editable Closing Note */}
            <div className="flex flex-col gap-2.5 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4 text-xs">
              <p className="font-medium text-foreground">{meta.privacy_notice}</p>
              <div className="flex flex-col gap-1">
                <Label htmlFor="rpt-modal-disclaimer" className="text-[11px] font-medium text-muted-foreground">
                  Keterangan Penutup / Arsip Resmi
                </Label>
                <Textarea
                  id="rpt-modal-disclaimer"
                  rows={2}
                  value={draftDisclaimer}
                  onChange={(e) => setDraftDisclaimer(e.target.value)}
                  className="bg-[var(--ds-surface)] text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-[var(--ds-surface)] px-6 py-3.5 sm:justify-between">
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleSave}
            >
              <Check className="size-4" data-icon="inline-start" />
              Simpan Perubahan
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCsv}
              disabled={downloadingCsv}
            >
              {downloadingCsv ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <Download className="size-4" data-icon="inline-start" />
              )}
              {downloadingCsv ? 'Mengunduh...' : 'Unduh CSV'}
            </Button>

            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={handlePrint}
            >
              <Printer className="size-4" data-icon="inline-start" />
              Cetak / PDF
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
