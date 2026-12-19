import { Info } from 'lucide-react';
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
import { INITIAL_ACTION_STATUS_OPTIONS } from './recommendationMeta';

export default function CreateActionFormSheet({
  open,
  onOpenChange,
  adoptingRec,
  form,
  onFormChange,
  departments,
  employees,
  submitting,
  onSubmit,
}) {
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={adoptingRec ? 'Adopsi Rekomendasi menjadi Tindak Lanjut' : 'Rencana Tindak Lanjut Baru'}
      description="Tetapkan departemen, penanggung jawab (PIC), rincian langkah, dan tenggat waktu penyelesaian."
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-6">
        {adoptingRec && (
          <div className="rounded-[6px] border border-info-border bg-info-subtle p-3.5 text-xs">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <Info className="size-4 text-info" />
              <span>Mengadopsi Rekomendasi Sistem</span>
            </div>
            <p className="mt-1 font-medium text-foreground">{adoptingRec.title}</p>
            <p className="mt-0.5 text-muted-foreground">
              Pemicu: {adoptingRec.trigger_label} ({adoptingRec.target?.name})
            </p>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="create-dept">Departemen Penanggung Jawab</Label>
          <Select
            value={form.department_id}
            onValueChange={(val) => onFormChange((prev) => ({ ...prev, department_id: val }))}
          >
            <SelectTrigger id="create-dept" className="h-9 w-full rounded-[6px] data-[size=default]:h-9">
              <SelectValue placeholder="Pilih departemen" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={String(dept.id)}>
                    {dept.code} - {dept.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="create-pic">Pegawai PIC</Label>
          <Select
            value={form.pic_employee_id}
            onValueChange={(val) => onFormChange((prev) => ({ ...prev, pic_employee_id: val }))}
          >
            <SelectTrigger id="create-pic" className="h-9 w-full rounded-[6px] data-[size=default]:h-9">
              <SelectValue placeholder="Pilih pegawai PIC" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {employees.map((emp) => (
                  <SelectItem key={emp.id} value={String(emp.id)}>
                    {emp.employee_code} - {emp.full_name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="create-title">Judul Rencana Tindakan</Label>
          <Input
            id="create-title"
            value={form.title}
            onChange={(e) => onFormChange((prev) => ({ ...prev, title: e.target.value }))}
            placeholder="Contoh: Redistribusi beban tugas sprint Q4"
            maxLength={255}
            required
            className="h-9 rounded-[6px]"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="create-plan">Rencana Tindakan Konkret</Label>
          <Textarea
            id="create-plan"
            value={form.action_plan}
            onChange={(e) => onFormChange((prev) => ({ ...prev, action_plan: e.target.value }))}
            rows={4}
            placeholder="Uraikan langkah perbaikan, penyesuaian kapasitas, atau jadwal pelatihan..."
            required
            className="rounded-[6px]"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="create-due-date">Tenggat Waktu</Label>
            <DatePicker
              id="create-due-date"
              value={form.due_date}
              onChange={(val) => onFormChange((prev) => ({ ...prev, due_date: val }))}
              className="h-9 rounded-[6px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="create-status">Status Awal</Label>
            <Select
              value={form.status}
              onValueChange={(val) => onFormChange((prev) => ({ ...prev, status: val }))}
            >
              <SelectTrigger id="create-status" className="h-9 w-full rounded-[6px] data-[size=default]:h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {INITIAL_ACTION_STATUS_OPTIONS.map((opt) => (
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
          <Label htmlFor="create-notes">Catatan Audit Awal (Opsional)</Label>
          <Textarea
            id="create-notes"
            value={form.notes}
            onChange={(e) => onFormChange((prev) => ({ ...prev, notes: e.target.value }))}
            rows={2}
            placeholder="Catatan awal untuk log audit NFR-08..."
            className="rounded-[6px]"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Batal
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting && <Spinner className="size-4" />}
            {adoptingRec ? 'Adopsi & Simpan' : 'Simpan Rencana'}
          </Button>
        </div>
      </form>
    </FormSheet>
  );
}
