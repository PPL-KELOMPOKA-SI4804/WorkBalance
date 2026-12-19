import { useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle } from 'lucide-react';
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
import {
  DatePicker,
  FormSheet,
  IssueKeyChip,
  StatusBadge,
} from '@/components/workbalance';
import {
  LEVEL_OPTIONS,
  computeGapMetrics,
  getProgressBarClass,
} from './competencyUtils';

export function AssessmentFormSheet({
  open,
  onOpenChange,
  editingAssessment,
  form,
  setForm,
  formError,
  submitting,
  onSubmit,
  isEmployeeMode,
  employeeOptions,
  catalogOptions,
}) {
  const prefersReducedMotion = useReducedMotion();

  const previewMetrics = useMemo(
    () => computeGapMetrics(form.current_level, form.target_level),
    [form.current_level, form.target_level]
  );

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        editingAssessment ? 'Ubah Penilaian Kompetensi' : 'Catat Penilaian Kompetensi'
      }
      description="Catat level kompetensi saat ini (skala 1-5) dan level target pengembangan."
      headerBadge={
        editingAssessment && (
          <>
            <IssueKeyChip
              prefix="CMP"
              id={editingAssessment.competency?.id || editingAssessment.id}
            />
            <StatusBadge
              status={
                editingAssessment.gap_status ||
                computeGapMetrics(
                  editingAssessment.current_level,
                  editingAssessment.target_level
                ).gapStatus
              }
            />
          </>
        )
      }
      size="md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Batal
          </Button>
          <Button
            type="submit"
            variant="default"
            form="employee-competency-form"
            disabled={submitting}
          >
            {submitting && <Spinner data-icon="inline-start" />}
            {submitting
              ? 'Menyimpan...'
              : editingAssessment
                ? 'Simpan Perubahan'
                : 'Simpan Penilaian'}
          </Button>
        </>
      }
    >
      <form
        id="employee-competency-form"
        onSubmit={onSubmit}
        className="flex flex-col gap-5"
      >
        <AnimatePresence initial={false}>
          {formError && (
            <motion.div
              key="comp-form-error"
              role="alert"
              initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              className="flex items-start gap-2.5 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{formError}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {!isEmployeeMode && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ec-employee-id" className="text-xs font-semibold">
              Pegawai <span className="text-danger">*</span>
            </Label>
            <Select
              name="employee_id"
              value={form.employee_id || undefined}
              onValueChange={(val) =>
                setForm((prev) => ({ ...prev, employee_id: val }))
              }
            >
              <SelectTrigger id="ec-employee-id" className="h-9 w-full rounded-[6px]">
                <SelectValue placeholder="Pilih Pegawai Aktif" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {employeeOptions.map((emp) => (
                    <SelectItem key={emp.id} value={String(emp.id)}>
                      <span className="inline-flex items-center gap-2">
                        <span className="font-mono text-xs font-normal text-muted-foreground">
                          {emp.employee_code || '-'}
                        </span>
                        <span>
                          {emp.full_name}
                          {emp.department?.name ? ` (${emp.department.name})` : ''}
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ec-competency-id" className="text-xs font-semibold">
            Kompetensi <span className="text-danger">*</span>
          </Label>
          <Select
            name="competency_id"
            value={form.competency_id || undefined}
            onValueChange={(val) =>
              setForm((prev) => ({ ...prev, competency_id: val }))
            }
          >
            <SelectTrigger id="ec-competency-id" className="h-9 w-full rounded-[6px]">
              <SelectValue placeholder="Pilih Kompetensi" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {catalogOptions.map((comp) => (
                  <SelectItem key={comp.id} value={String(comp.id)}>
                    {comp.name} ({comp.category})
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ec-current-level" className="text-xs font-semibold">
              Level Saat Ini <span className="text-danger">*</span>
            </Label>
            <Select
              name="current_level"
              value={form.current_level}
              onValueChange={(val) =>
                setForm((prev) => ({ ...prev, current_level: val }))
              }
            >
              <SelectTrigger id="ec-current-level" className="h-9 w-full rounded-[6px]">
                <SelectValue placeholder="Pilih Level" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {LEVEL_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ec-target-level" className="text-xs font-semibold">
              Level Target <span className="text-danger">*</span>
            </Label>
            <Select
              name="target_level"
              value={form.target_level}
              onValueChange={(val) =>
                setForm((prev) => ({ ...prev, target_level: val }))
              }
            >
              <SelectTrigger id="ec-target-level" className="h-9 w-full rounded-[6px]">
                <SelectValue placeholder="Pilih Target" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {LEVEL_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ec-assessed-at" className="text-xs font-semibold">
            Tanggal Penilaian
          </Label>
          <DatePicker
            id="ec-assessed-at"
            ariaLabel="Tanggal Penilaian"
            value={form.last_assessed_at}
            onChange={(val) =>
              setForm((prev) => ({ ...prev, last_assessed_at: val }))
            }
            className="h-9 rounded-[6px]"
          />
        </div>

        {/* Live Gap Preview */}
        <div className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Pratinjau Kesenjangan
            </span>
            <StatusBadge status={previewMetrics.gapStatus} />
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full transition-all duration-200 ${getProgressBarClass(
                previewMetrics.gapStatus
              )}`}
              style={{ width: `${Math.max(8, previewMetrics.attainmentRate)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
            <span>
              Gap: {previewMetrics.gap === 0 ? '0 level' : `-${previewMetrics.gap} level`}
            </span>
            <span>Capaian: {previewMetrics.attainmentRate.toFixed(1)}%</span>
          </div>
        </div>
      </form>
    </FormSheet>
  );
}
