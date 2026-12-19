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
import { DatePicker, FormSheet } from '@/components/workbalance';

export default function TaskFormSheet({
  open,
  onOpenChange,
  editingTask,
  form,
  setForm,
  formError,
  submitting,
  departments,
  onSubmit,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <FormSheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
      title={editingTask ? 'Ubah Data Tugas' : 'Tambah Tugas Baru'}
      description="Lengkapi ruang lingkup pekerjaan, estimasi jam, prioritas, dan tenggat waktu."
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
          <Button type="submit" form="task-form" variant="default" disabled={submitting}>
            {submitting && <Spinner data-icon="inline-start" />}
            {submitting ? 'Menyimpan...' : editingTask ? 'Simpan Perubahan' : 'Simpan Tugas'}
          </Button>
        </>
      }
    >
      <form id="task-form" onSubmit={onSubmit} className="flex flex-col gap-5">
        <AnimatePresence initial={false}>
          {formError && (
            <motion.div
              key="task-form-error"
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
          <Label htmlFor="task-title" className="text-xs font-semibold">
            Judul Tugas <span className="text-danger">*</span>
          </Label>
          <Input
            id="task-title"
            name="title"
            type="text"
            required
            maxLength={200}
            value={form.title}
            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
            placeholder="Contoh: Penyusunan Laporan Kepatuhan K3 Q4"
            className="h-9 rounded-[6px]"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-department" className="text-xs font-semibold">
              Departemen <span className="text-danger">*</span>
            </Label>
            <Select
              name="department_id"
              value={form.department_id || undefined}
              onValueChange={(val) => setForm((prev) => ({ ...prev, department_id: val }))}
            >
              <SelectTrigger
                id="task-department"
                className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
              >
                <SelectValue placeholder="Pilih Departemen" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={String(dept.id)}>
                      {dept.code ? (
                        <span className="inline-flex items-center gap-2">
                          <span className="font-mono text-xs text-muted-foreground">
                            {dept.code}
                          </span>
                          <span>{dept.name}</span>
                        </span>
                      ) : (
                        dept.name
                      )}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-estimated-hours" className="text-xs font-semibold">
              Estimasi Waktu (Jam) <span className="text-danger">*</span>
            </Label>
            <Input
              id="task-estimated-hours"
              name="estimated_hours"
              type="number"
              required
              min="0.5"
              max="500"
              step="0.5"
              value={form.estimated_hours}
              onChange={(e) => setForm((prev) => ({ ...prev, estimated_hours: e.target.value }))}
              className="h-9 rounded-[6px] tabular-nums"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-priority" className="text-xs font-semibold">
              Tingkat Prioritas <span className="text-danger">*</span>
            </Label>
            <Select
              name="priority"
              value={form.priority}
              onValueChange={(val) => setForm((prev) => ({ ...prev, priority: val }))}
            >
              <SelectTrigger
                id="task-priority"
                className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
              >
                <SelectValue placeholder="Pilih Prioritas" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="low">Rendah (Low)</SelectItem>
                  <SelectItem value="medium">Sedang (Medium)</SelectItem>
                  <SelectItem value="high">Tinggi (High)</SelectItem>
                  <SelectItem value="critical">Kritis (Critical)</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-due-date" className="text-xs font-semibold">
              Tenggat Waktu <span className="text-danger">*</span>
            </Label>
            <DatePicker
              id="task-due-date"
              value={form.due_date}
              onChange={(val) => setForm((prev) => ({ ...prev, due_date: val }))}
              placeholder="Pilih tanggal"
              ariaLabel="Tenggat Waktu"
              className="h-9 rounded-[6px]"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="task-status" className="text-xs font-semibold">
            Status Tugas
          </Label>
          <Select
            name="status"
            value={form.status}
            onValueChange={(val) => setForm((prev) => ({ ...prev, status: val }))}
          >
            <SelectTrigger
              id="task-status"
              className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
            >
              <SelectValue placeholder="Pilih Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="task-description" className="text-xs font-semibold">
            Deskripsi Tugas (Opsional)
          </Label>
          <Textarea
            id="task-description"
            name="description"
            rows={4}
            maxLength={2000}
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Rincian ruang lingkup pekerjaan atau target keluaran..."
            className="rounded-[6px]"
          />
        </div>
      </form>
    </FormSheet>
  );
}
