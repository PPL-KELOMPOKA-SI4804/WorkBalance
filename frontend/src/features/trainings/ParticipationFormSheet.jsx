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
import { DatePicker, FormSheet, IssueKeyChip } from '@/components/workbalance';

export function ParticipationFormSheet({
  open,
  onOpenChange,
  editingParticipation,
  form,
  setForm,
  formError,
  submitting,
  onSubmit,
  trainingOptions,
  employeeOptions,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        editingParticipation ? 'Ubah Status Partisipasi' : 'Daftarkan Peserta Pelatihan'
      }
      description="Pilih program pelatihan, pegawai peserta, serta status kelulusan kompetensi."
      headerBadge={
        editingParticipation ? (
          <IssueKeyChip prefix="PRT" id={editingParticipation.id} />
        ) : undefined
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
            form="training-participation-form"
            disabled={submitting}
          >
            {submitting && <Spinner data-icon="inline-start" />}
            {submitting
              ? 'Menyimpan...'
              : editingParticipation
                ? 'Simpan Perubahan'
                : 'Daftarkan Peserta'}
          </Button>
        </>
      }
    >
      <form
        id="training-participation-form"
        onSubmit={onSubmit}
        className="flex flex-col gap-5"
      >
        <AnimatePresence initial={false}>
          {formError && (
            <motion.div
              key="tp-form-error"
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

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tp-training-id" className="text-xs font-semibold">
            Program Pelatihan <span className="text-danger">*</span>
          </Label>
          <Select
            name="training_id"
            value={form.training_id || undefined}
            onValueChange={(val) => setForm((prev) => ({ ...prev, training_id: val }))}
          >
            <SelectTrigger
              id="tp-training-id"
              className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
            >
              <SelectValue placeholder="Pilih Program Pelatihan" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {trainingOptions.map((t) => (
                  <SelectItem key={t.id} value={String(t.id)}>
                    {t.title} ({Number(t.duration_hours || 0).toFixed(1)}j)
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tp-employee-id" className="text-xs font-semibold">
            Pegawai Peserta <span className="text-danger">*</span>
          </Label>
          <Select
            name="employee_id"
            value={form.employee_id || undefined}
            onValueChange={(val) => setForm((prev) => ({ ...prev, employee_id: val }))}
          >
            <SelectTrigger
              id="tp-employee-id"
              className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
            >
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tp-status" className="text-xs font-semibold">
              Status Keikutsertaan <span className="text-danger">*</span>
            </Label>
            <Select
              name="status"
              value={form.status}
              onValueChange={(val) => setForm((prev) => ({ ...prev, status: val }))}
            >
              <SelectTrigger
                id="tp-status"
                className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
              >
                <SelectValue placeholder="Pilih Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="enrolled">Terdaftar (Enrolled)</SelectItem>
                  <SelectItem value="completed">Lulus (Completed)</SelectItem>
                  <SelectItem value="dropped">Batal / Mundur (Dropped)</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          {form.status === 'completed' && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tp-completion-date" className="text-xs font-semibold">
                Tanggal Kelulusan <span className="text-danger">*</span>
              </Label>
              <DatePicker
                id="tp-completion-date"
                ariaLabel="Tanggal Kelulusan"
                value={form.completion_date}
                onChange={(val) =>
                  setForm((prev) => ({ ...prev, completion_date: val }))
                }
                className="h-9 rounded-[6px]"
              />
            </div>
          )}
        </div>
      </form>
    </FormSheet>
  );
}
