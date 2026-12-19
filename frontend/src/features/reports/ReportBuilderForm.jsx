import { Download, FileCheck2, Printer, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { MonthPicker } from '@/components/workbalance';
import { ALL_VALUE } from './reportUtils';

export function ReportBuilderForm({
  periodMonth,
  defaultPeriod,
  onPeriodMonthChange,
  departmentId,
  onDepartmentChange,
  departments,
  notes,
  onNotesChange,
  includeEmployeeRisks,
  onIncludeEmployeeRisksChange,
  includeSafetySummary,
  onIncludeSafetySummaryChange,
  includeCompetencySummary,
  onIncludeCompetencySummaryChange,
  loading,
  generating,
  downloadingCsv,
  hasReport,
  onSubmit,
  onReset,
  onPrintPdf,
  onDownloadCsv,
}) {
  return (
    <form
      onSubmit={onSubmit}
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
          <Button type="button" variant="ghost" size="sm" onClick={onReset}>
            <RotateCcw className="size-4" data-icon="inline-start" />
            Reset
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onPrintPdf}
            disabled={loading || !hasReport}
          >
            <Printer className="size-4" data-icon="inline-start" />
            Cetak / PDF
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDownloadCsv}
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
            onChange={(val) => onPeriodMonthChange(val || defaultPeriod)}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rpt-department" className="text-xs font-semibold">
            Cakupan Departemen
          </Label>
          <Select
            name="department_id"
            value={departmentId || ALL_VALUE}
            onValueChange={(val) => onDepartmentChange(val === ALL_VALUE ? '' : val)}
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
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Catatan fokus evaluasi atau arahan tindak lanjut..."
            className="min-h-8 rounded-[6px] text-xs"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-6 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] px-4 py-2.5">
        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
          <Switch
            checked={includeEmployeeRisks}
            onCheckedChange={onIncludeEmployeeRisksChange}
          />
          <span>Sertakan Sorotan Risiko Pegawai</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
          <Switch
            checked={includeSafetySummary}
            onCheckedChange={onIncludeSafetySummaryChange}
          />
          <span>Sertakan Ringkasan K3</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
          <Switch
            checked={includeCompetencySummary}
            onCheckedChange={onIncludeCompetencySummaryChange}
          />
          <span>Sertakan Ringkasan Kompetensi</span>
        </label>
      </div>
    </form>
  );
}
