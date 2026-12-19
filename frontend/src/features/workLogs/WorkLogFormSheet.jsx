import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { Textarea } from '@/components/ui/textarea';
import { DatePicker, FormSheet, IssueKeyChip } from '@/components/workbalance';
import { formatHours, toISODateLocal } from '@/lib/format';
import { NONE_ASSIGNMENT_VALUE } from './workLogMeta';

export default function WorkLogFormSheet({
  open,
  onOpenChange,
  editingLog,
  isAdmin,
  form,
  setForm,
  formError,
  submitting,
  employees,
  modalEligibleAssignments,
  selectedAssignmentDate,
  onSubmit,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <FormSheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
      title={editingLog ? 'Edit Catatan Work Log' : 'Catat Waktu Kerja Aktual'}
      description="Dokumentasikan durasi jam kerja dan aktivitas untuk perbandingan realisasi."
      headerBadge={editingLog ? <IssueKeyChip prefix="LOG" id={editingLog.id} /> : undefined}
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
          <Button type="submit" form="work-log-form" variant="default" disabled={submitting}>
            {submitting && <Spinner data-icon="inline-start" />}
            {submitting
              ? 'Menyimpan...'
              : editingLog
                ? 'Simpan Perubahan'
                : 'Simpan Work Log'}
          </Button>
        </>
      }
    >
      <form id="work-log-form" onSubmit={onSubmit} className="flex flex-col gap-5">
        <AnimatePresence initial={false}>
          {formError && (
            <motion.div
              key="wl-form-error"
              role="alert"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="flex items-start gap-2 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{formError}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {isAdmin && !editingLog && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="wl-employee" className="text-xs font-semibold">
              Pegawai Pelaksana <span className="text-danger">*</span>
            </Label>
            <Select
              name="employee_id"
              value={form.employee_id || undefined}
              onValueChange={(val) =>
                setForm((prev) => ({
                  ...prev,
                  employee_id: val,
                  task_assignment_id: '',
                }))
              }
            >
              <SelectTrigger
                id="wl-employee"
                className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
              >
                <SelectValue placeholder="Pilih pegawai..." />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={String(emp.id)}>
                      <span className="inline-flex items-center gap-2">
                        <span className="font-mono text-xs text-muted-foreground">
                          {emp.employee_code}
                        </span>
                        <span>{emp.full_name}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="wl-assignment" className="text-xs font-semibold">
            Penugasan Tugas (Opsional)
          </Label>
          <Select
            name="task_assignment_id"
            value={form.task_assignment_id || NONE_ASSIGNMENT_VALUE}
            onValueChange={(val) =>
              setForm((prev) => ({
                ...prev,
                task_assignment_id: val === NONE_ASSIGNMENT_VALUE ? '' : val,
              }))
            }
          >
            <SelectTrigger
              id="wl-assignment"
              className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
            >
              <SelectValue placeholder="Aktivitas Umum (Tanpa tautan tugas)" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={NONE_ASSIGNMENT_VALUE}>
                  Aktivitas Umum (Tanpa tautan tugas)
                </SelectItem>
                {modalEligibleAssignments.map((assign) => (
                  <SelectItem key={assign.id} value={String(assign.id)}>
                    {assign.task?.title || `Penugasan #${assign.id}`} (Est:{' '}
                    {formatHours(assign.estimated_hours)}, Aktual:{' '}
                    {formatHours(assign.actual_hours)})
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="wl-work-date" className="text-xs font-semibold">
              Tanggal Kerja <span className="text-danger">*</span>
            </Label>
            <DatePicker
              id="wl-work-date"
              value={form.work_date}
              minDate={selectedAssignmentDate || undefined}
              maxDate={toISODateLocal()}
              onChange={(val) => setForm((prev) => ({ ...prev, work_date: val }))}
              placeholder="Pilih tanggal"
              ariaLabel="Tanggal Kerja"
              className="h-9 rounded-[6px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="wl-hours-spent" className="text-xs font-semibold">
              Durasi Aktual (Jam) <span className="text-danger">*</span>
            </Label>
            <Input
              id="wl-hours-spent"
              name="hours_spent"
              type="number"
              step="0.25"
              min="0.25"
              max="24"
              required
              value={form.hours_spent}
              onChange={(e) => setForm((prev) => ({ ...prev, hours_spent: e.target.value }))}
              className="h-9 rounded-[6px] tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="wl-activity-description" className="text-xs font-semibold">
            Deskripsi Aktivitas Kerja <span className="text-danger">*</span>
          </Label>
          <Textarea
            id="wl-activity-description"
            name="activity_description"
            rows={4}
            required
            value={form.activity_description}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, activity_description: e.target.value }))
            }
            placeholder="Tuliskan aktivitas yang dikerjakan, progres modul, atau hasil pekerjaan hari ini..."
            className="rounded-[6px]"
          />
          <span className="text-xs text-muted-foreground tabular-nums">
            Minimal 5 karakter ({form.activity_description.trim().length} karakter tertulis).
          </span>
        </div>
      </form>
    </FormSheet>
  );
}
