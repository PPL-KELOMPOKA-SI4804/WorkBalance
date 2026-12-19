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
import { DatePicker, FormSheet } from '@/components/workbalance';
import { NO_ASSIGNMENT_VALUE } from './dashboardUtils';

export default function QuickWorkLogSheet({
  open,
  onOpenChange,
  submitting,
  errorMsg,
  form,
  onFormChange,
  activeAssignments,
  onSubmit,
}) {
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Catat Log Kerja"
      description="Simpan durasi kerja harian untuk memperbarui beban kerja Anda."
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
            form="quick-work-log-form"
            disabled={submitting}
          >
            {submitting && <Spinner data-icon="inline-start" />}
            Simpan
          </Button>
        </>
      }
    >
      <form
        id="quick-work-log-form"
        onSubmit={onSubmit}
        className="flex flex-col gap-4"
      >
        {errorMsg && (
          <div
            role="alert"
            className="rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
          >
            {errorMsg}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="quick-log-assignment" className="text-xs font-semibold">
            Penugasan (Opsional)
          </Label>
          <Select
            value={form.task_assignment_id || NO_ASSIGNMENT_VALUE}
            onValueChange={(val) =>
              onFormChange((prev) => ({
                ...prev,
                task_assignment_id: val === NO_ASSIGNMENT_VALUE ? '' : val,
              }))
            }
          >
            <SelectTrigger
              id="quick-log-assignment"
              className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
            >
              <SelectValue placeholder="Aktivitas umum" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={NO_ASSIGNMENT_VALUE}>Aktivitas umum</SelectItem>
                {activeAssignments.map((a) => (
                  <SelectItem key={a.id} value={String(a.id)}>
                    {a.task?.title || `Penugasan #${a.id}`}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="quick-log-date" className="text-xs font-semibold">
              Tanggal <span className="text-danger">*</span>
            </Label>
            <DatePicker
              id="quick-log-date"
              value={form.work_date}
              onChange={(val) => onFormChange((prev) => ({ ...prev, work_date: val }))}
              ariaLabel="Tanggal kerja"
              className="h-9 rounded-[6px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="quick-log-hours" className="text-xs font-semibold">
              Durasi (Jam) <span className="text-danger">*</span>
            </Label>
            <Input
              id="quick-log-hours"
              name="hours_spent"
              type="number"
              step="0.25"
              min="0.25"
              max="24"
              required
              className="h-9 rounded-[6px] tabular-nums"
              value={form.hours_spent}
              onChange={(e) => onFormChange((prev) => ({ ...prev, hours_spent: e.target.value }))}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="quick-log-desc" className="text-xs font-semibold">
            Deskripsi Aktivitas <span className="text-danger">*</span>
          </Label>
          <Textarea
            id="quick-log-desc"
            name="activity_description"
            rows={4}
            required
            className="rounded-[6px]"
            placeholder="Ringkas pekerjaan yang diselesaikan hari ini..."
            value={form.activity_description}
            onChange={(e) =>
              onFormChange((prev) => ({ ...prev, activity_description: e.target.value }))
            }
          />
        </div>
      </form>
    </FormSheet>
  );
}
