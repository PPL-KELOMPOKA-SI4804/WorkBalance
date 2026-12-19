import { AlertCircle } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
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
import { FormSheet, IssueKeyChip } from '@/components/workbalance';

export default function EmploymentTypeFormSheet({
  open,
  onOpenChange,
  editingType,
  form,
  onFieldChange,
  formError,
  fieldErrors = {},
  submitting,
  onSubmit,
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <FormSheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
      title={editingType ? 'Ubah Jenis Kepegawaian' : 'Tambah Jenis Kepegawaian'}
      description="Tetapkan standar hari kerja dan jam kerja normal mingguan sesuai PP No. 35/2021."
      headerBadge={
        editingType ? <IssueKeyChip prefix="TYP" id={editingType.id} /> : undefined
      }
      size="sm"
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
            form="employment-type-form"
            disabled={submitting}
          >
            {submitting && <Spinner data-icon="inline-start" />}
            {submitting ? 'Menyimpan...' : 'Simpan'}
          </Button>
        </>
      }
    >
      <form id="employment-type-form" onSubmit={onSubmit} className="flex flex-col gap-5">
        <AnimatePresence initial={false}>
          {formError && (
            <motion.div
              key="type-form-error"
              role="alert"
              initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="flex items-start gap-2 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{formError}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="type-name" className="text-xs font-semibold">
            Nama Jenis Kepegawaian <span className="text-danger">*</span>
          </Label>
          <Input
            id="type-name"
            name="name"
            type="text"
            required
            value={form.name}
            onChange={(e) => onFieldChange('name', e.target.value)}
            placeholder="Misal: Tetap (PKWTT)"
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? 'type-name-error' : undefined}
            className="h-9 rounded-[6px]"
          />
          {fieldErrors.name && (
            <p id="type-name-error" role="alert" className="text-xs text-danger">
              {fieldErrors.name}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="type-work-days" className="text-xs font-semibold">
              Hari Kerja / Minggu <span className="text-danger">*</span>
            </Label>
            <Select
              name="work_days_per_week"
              value={form.work_days_per_week}
              onValueChange={(val) => onFieldChange('work_days_per_week', val)}
            >
              <SelectTrigger
                id="type-work-days"
                aria-invalid={Boolean(fieldErrors.work_days_per_week)}
                aria-describedby={
                  fieldErrors.work_days_per_week ? 'type-work-days-error' : undefined
                }
                className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
              >
                <SelectValue placeholder="Pilih Hari Kerja" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="5">5 Hari (8 jam/hari)</SelectItem>
                  <SelectItem value="6">6 Hari (7 jam/hari)</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            {fieldErrors.work_days_per_week && (
              <p id="type-work-days-error" role="alert" className="text-xs text-danger">
                {fieldErrors.work_days_per_week}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="type-weekly-hours" className="text-xs font-semibold">
              Jam Normal / Minggu <span className="text-danger">*</span>
            </Label>
            <Input
              id="type-weekly-hours"
              name="normal_weekly_hours"
              type="number"
              min={1}
              max={80}
              required
              value={form.normal_weekly_hours}
              onChange={(e) => onFieldChange('normal_weekly_hours', e.target.value)}
              aria-invalid={Boolean(fieldErrors.normal_weekly_hours)}
              aria-describedby={
                fieldErrors.normal_weekly_hours ? 'type-weekly-hours-error' : undefined
              }
              className="h-9 rounded-[6px] tabular-nums"
            />
            {fieldErrors.normal_weekly_hours && (
              <p id="type-weekly-hours-error" role="alert" className="text-xs text-danger">
                {fieldErrors.normal_weekly_hours}
              </p>
            )}
          </div>
        </div>
      </form>
    </FormSheet>
  );
}
