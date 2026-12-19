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
import { DatePicker, FormSheet } from '@/components/workbalance';

export default function TaskAssignmentFormSheet({
  open,
  onOpenChange,
  editingAssignment,
  form,
  setForm,
  formError,
  submitting,
  taskOptions,
  employeeOptions,
  onTaskSelectChange,
  onSubmit,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <FormSheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
      title={editingAssignment ? 'Ubah Penugasan Pegawai' : 'Tambah Penugasan Baru'}
      description="Distribusikan tugas kepada pegawai aktif beserta tenggat dan status pelaksanaan."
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
          <Button type="submit" form="assignment-form" variant="default" disabled={submitting}>
            {submitting && <Spinner data-icon="inline-start" />}
            {submitting
              ? 'Menyimpan...'
              : editingAssignment
                ? 'Simpan Perubahan'
                : 'Simpan Penugasan'}
          </Button>
        </>
      }
    >
      <form id="assignment-form" onSubmit={onSubmit} className="flex flex-col gap-5">
        <AnimatePresence initial={false}>
          {formError && (
            <motion.div
              key="assignment-form-error"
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

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="assignment-task" className="text-xs font-semibold">
            Tugas yang Ditugaskan <span className="text-danger">*</span>
          </Label>
          <Select
            name="task_id"
            value={form.task_id || undefined}
            onValueChange={onTaskSelectChange}
          >
            <SelectTrigger
              id="assignment-task"
              className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
            >
              <SelectValue placeholder="Pilih Tugas" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {taskOptions.map((task) => (
                  <SelectItem key={task.id} value={String(task.id)}>
                    <span className="inline-flex items-center gap-2">
                      {task.department?.code && (
                        <span className="font-mono text-xs text-muted-foreground">
                          {task.department.code}
                        </span>
                      )}
                      <span>
                        {task.title} ({Number(task.estimated_hours || 0).toFixed(1)}j)
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="assignment-employee" className="text-xs font-semibold">
            Pegawai Penerima <span className="text-danger">*</span>
          </Label>
          <Select
            name="employee_id"
            value={form.employee_id || undefined}
            onValueChange={(val) => setForm((prev) => ({ ...prev, employee_id: val }))}
          >
            <SelectTrigger
              id="assignment-employee"
              className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
            >
              <SelectValue placeholder="Pilih Pegawai Aktif" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {employeeOptions.map((emp) => (
                  <SelectItem key={emp.id} value={String(emp.id)}>
                    <span className="inline-flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {emp.employee_code}
                      </span>
                      <span>
                        {emp.full_name}
                        {emp.department?.name ? ` · ${emp.department.name}` : ''}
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
            <Label htmlFor="assignment-deadline" className="text-xs font-semibold">
              Tenggat Penugasan <span className="text-danger">*</span>
            </Label>
            <DatePicker
              id="assignment-deadline"
              value={form.deadline}
              onChange={(val) => setForm((prev) => ({ ...prev, deadline: val }))}
              placeholder="Pilih tanggal"
              ariaLabel="Tenggat Penugasan"
              className="h-9 rounded-[6px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="assignment-status" className="text-xs font-semibold">
              Status Penugasan
            </Label>
            <Select
              name="status"
              value={form.status}
              onValueChange={(val) => setForm((prev) => ({ ...prev, status: val }))}
            >
              <SelectTrigger
                id="assignment-status"
                className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
              >
                <SelectValue placeholder="Pilih Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="assigned">Assigned</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>
      </form>
    </FormSheet>
  );
}
