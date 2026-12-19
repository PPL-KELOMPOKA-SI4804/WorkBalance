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
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { FormSheet, IssueKeyChip } from '@/components/workbalance';
import { NO_MANAGER_VALUE } from './departmentMeta';

export default function DepartmentFormSheet({
  open,
  onOpenChange,
  editingDepartment,
  form,
  onFieldChange,
  formError,
  fieldErrors = {},
  submitting,
  onSubmit,
  managerOptions,
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <FormSheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
      title={editingDepartment ? 'Ubah Departemen' : 'Tambah Departemen'}
      description={
        editingDepartment
          ? `Perbarui informasi kode, manajer, atau deskripsi untuk ${editingDepartment.name}.`
          : 'Tambahkan unit departemen baru ke struktur organisasi.'
      }
      headerBadge={
        editingDepartment ? <IssueKeyChip code={editingDepartment.code} /> : undefined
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
            form="department-form"
            disabled={submitting}
          >
            {submitting && <Spinner data-icon="inline-start" />}
            {submitting
              ? 'Menyimpan...'
              : editingDepartment
                ? 'Simpan Perubahan'
                : 'Simpan Departemen'}
          </Button>
        </>
      }
    >
      <form id="department-form" onSubmit={onSubmit} className="flex flex-col gap-5">
        <AnimatePresence initial={false}>
          {formError && (
            <motion.div
              key="department-form-error"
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="dept-code" className="text-xs font-semibold">
              Kode Departemen <span className="text-danger">*</span>
            </Label>
            <Input
              id="dept-code"
              name="code"
              type="text"
              required
              maxLength={30}
              value={form.code}
              onChange={(e) => onFieldChange('code', e.target.value)}
              placeholder="FIN"
              aria-invalid={Boolean(fieldErrors.code)}
              aria-describedby={fieldErrors.code ? 'dept-code-error' : undefined}
              className="h-9 rounded-[6px] tabular-nums"
            />
            {fieldErrors.code && (
              <p id="dept-code-error" role="alert" className="text-xs text-danger">
                {fieldErrors.code}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="dept-name" className="text-xs font-semibold">
              Nama Departemen <span className="text-danger">*</span>
            </Label>
            <Input
              id="dept-name"
              name="name"
              type="text"
              required
              maxLength={150}
              value={form.name}
              onChange={(e) => onFieldChange('name', e.target.value)}
              placeholder="Keuangan & Akuntansi"
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? 'dept-name-error' : undefined}
              className="h-9 rounded-[6px]"
            />
            {fieldErrors.name && (
              <p id="dept-name-error" role="alert" className="text-xs text-danger">
                {fieldErrors.name}
              </p>
            )}
          </div>
        </div>

        <Separator />

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="dept-manager" className="text-xs font-semibold">
              Manajer Departemen (Opsional)
            </Label>
            <Select
              name="manager_id"
              value={form.manager_id || NO_MANAGER_VALUE}
              onValueChange={(val) =>
                onFieldChange('manager_id', val === NO_MANAGER_VALUE ? '' : val)
              }
            >
              <SelectTrigger
                id="dept-manager"
                aria-invalid={Boolean(fieldErrors.manager_id)}
                aria-describedby={fieldErrors.manager_id ? 'dept-manager-error' : undefined}
                className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
              >
                <SelectValue placeholder="Belum Ditentukan" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={NO_MANAGER_VALUE}>Belum Ditentukan</SelectItem>
                  {managerOptions.map((emp) => (
                    <SelectItem key={emp.id} value={String(emp.id)}>
                      {emp.full_name} ({emp.employee_code})
                      {emp.position?.title ? ` · ${emp.position.title}` : ''}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {fieldErrors.manager_id && (
              <p id="dept-manager-error" role="alert" className="text-xs text-danger">
                {fieldErrors.manager_id}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="dept-description" className="text-xs font-semibold">
              Deskripsi Unit / Fungsi (Opsional)
            </Label>
            <Textarea
              id="dept-description"
              name="description"
              rows={3}
              maxLength={1000}
              value={form.description}
              onChange={(e) => onFieldChange('description', e.target.value)}
              placeholder="Ringkasan ruang lingkup tanggung jawab departemen..."
              aria-invalid={Boolean(fieldErrors.description)}
              aria-describedby={fieldErrors.description ? 'dept-description-error' : undefined}
              className="rounded-[6px]"
            />
            {fieldErrors.description && (
              <p id="dept-description-error" role="alert" className="text-xs text-danger">
                {fieldErrors.description}
              </p>
            )}
          </div>
        </div>
      </form>
    </FormSheet>
  );
}
