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
import { DatePicker, FormSheet, IssueKeyChip } from '@/components/workbalance';

export default function EmployeeFormSheet({
  open,
  onOpenChange,
  editingEmployee,
  form,
  onFieldChange,
  formError,
  fieldErrors = {},
  submitting,
  onSubmit,
  departments,
  positions,
  employmentTypes,
}) {
  const shouldReduceMotion = useReducedMotion();
  const hasExistingAccount = Boolean(editingEmployee?.user_account?.id);
  const passwordRequired = !hasExistingAccount && Boolean(form.email.trim());

  return (
    <FormSheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
      title={editingEmployee ? 'Ubah Pegawai' : 'Tambah Pegawai'}
      description={
        editingEmployee
          ? `Perbarui profil kepegawaian dan akses akun untuk ${editingEmployee.full_name}.`
          : 'Daftarkan profil pegawai baru beserta akun login dan peran aksesnya.'
      }
      headerBadge={
        editingEmployee ? <IssueKeyChip code={editingEmployee.employee_code} /> : undefined
      }
      size="lg"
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
            form="employee-form"
            disabled={submitting}
          >
            {submitting && <Spinner data-icon="inline-start" />}
            {submitting
              ? 'Menyimpan...'
              : editingEmployee
                ? 'Simpan Perubahan'
                : 'Simpan Pegawai'}
          </Button>
        </>
      }
    >
      <form id="employee-form" onSubmit={onSubmit} className="flex flex-col gap-6">
        <AnimatePresence initial={false}>
          {formError && (
            <motion.div
              key="employee-form-error"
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

        <div className="flex flex-col gap-4">
          <p className="text-xs font-semibold text-foreground">Identitas &amp; Penempatan</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-code" className="text-xs font-semibold">
                Kode Pegawai <span className="text-danger">*</span>
              </Label>
              <Input
                id="emp-code"
                name="employee_code"
                type="text"
                required
                value={form.employee_code}
                onChange={(e) => onFieldChange('employee_code', e.target.value)}
                placeholder="EMP-006"
                aria-invalid={Boolean(fieldErrors.employee_code)}
                aria-describedby={fieldErrors.employee_code ? 'emp-code-error' : undefined}
                className="h-9 rounded-[6px] tabular-nums"
              />
              {fieldErrors.employee_code && (
                <p id="emp-code-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.employee_code}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-full-name" className="text-xs font-semibold">
                Nama Lengkap <span className="text-danger">*</span>
              </Label>
              <Input
                id="emp-full-name"
                name="full_name"
                type="text"
                required
                value={form.full_name}
                onChange={(e) => onFieldChange('full_name', e.target.value)}
                placeholder="Nama lengkap pegawai"
                aria-invalid={Boolean(fieldErrors.full_name)}
                aria-describedby={fieldErrors.full_name ? 'emp-full-name-error' : undefined}
                className="h-9 rounded-[6px]"
              />
              {fieldErrors.full_name && (
                <p id="emp-full-name-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.full_name}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-department" className="text-xs font-semibold">
                Departemen <span className="text-danger">*</span>
              </Label>
              <Select
                name="department_id"
                value={form.department_id || undefined}
                onValueChange={(val) => onFieldChange('department_id', val)}
              >
                <SelectTrigger
                  id="emp-department"
                  aria-invalid={Boolean(fieldErrors.department_id)}
                  aria-describedby={
                    fieldErrors.department_id ? 'emp-department-error' : undefined
                  }
                  className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                >
                  <SelectValue placeholder="Pilih Departemen" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={String(d.id)}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {fieldErrors.department_id && (
                <p id="emp-department-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.department_id}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-position" className="text-xs font-semibold">
                Jabatan / Posisi <span className="text-danger">*</span>
              </Label>
              <Select
                name="position_id"
                value={form.position_id || undefined}
                onValueChange={(val) => onFieldChange('position_id', val)}
              >
                <SelectTrigger
                  id="emp-position"
                  aria-invalid={Boolean(fieldErrors.position_id)}
                  aria-describedby={fieldErrors.position_id ? 'emp-position-error' : undefined}
                  className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                >
                  <SelectValue placeholder="Pilih Jabatan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {positions.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.title}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {fieldErrors.position_id && (
                <p id="emp-position-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.position_id}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-type" className="text-xs font-semibold">
                Jenis Kepegawaian <span className="text-danger">*</span>
              </Label>
              <Select
                name="employment_type_id"
                value={form.employment_type_id || undefined}
                onValueChange={(val) => onFieldChange('employment_type_id', val)}
              >
                <SelectTrigger
                  id="emp-type"
                  aria-invalid={Boolean(fieldErrors.employment_type_id)}
                  aria-describedby={
                    fieldErrors.employment_type_id ? 'emp-type-error' : undefined
                  }
                  className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                >
                  <SelectValue placeholder="Pilih Jenis Kepegawaian" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {employmentTypes.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {fieldErrors.employment_type_id && (
                <p id="emp-type-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.employment_type_id}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-join-date" className="text-xs font-semibold">
                Tanggal Bergabung <span className="text-danger">*</span>
              </Label>
              <DatePicker
                id="emp-join-date"
                value={form.join_date}
                onChange={(val) => onFieldChange('join_date', val)}
                ariaLabel="Tanggal Bergabung"
                className="h-9 rounded-[6px]"
              />
              {fieldErrors.join_date && (
                <p id="emp-join-date-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.join_date}
                </p>
              )}
            </div>
          </div>
        </div>

        <Separator />

        <div className="flex flex-col gap-4">
          <p className="text-xs font-semibold text-foreground">Akun &amp; Akses</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-email" className="text-xs font-semibold">
                Email Akun
              </Label>
              <Input
                id="emp-email"
                name="email"
                type="email"
                autoComplete="off"
                value={form.email}
                onChange={(e) => onFieldChange('email', e.target.value)}
                placeholder="pegawai@workbalance.id"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'emp-email-error' : undefined}
                className="h-9 rounded-[6px]"
              />
              {fieldErrors.email && (
                <p id="emp-email-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-password" className="text-xs font-semibold">
                {hasExistingAccount ? 'Kata Sandi Baru (Opsional)' : 'Kata Sandi Awal'}
                {passwordRequired && <span className="ml-1 text-danger">*</span>}
              </Label>
              <Input
                id="emp-password"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required={passwordRequired}
                value={form.password}
                onChange={(e) => onFieldChange('password', e.target.value)}
                placeholder={
                  hasExistingAccount
                    ? 'Kosongkan jika tidak mengubah sandi'
                    : 'Minimal 8 karakter (wajib jika email diisi)'
                }
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? 'emp-password-error' : undefined}
                className="h-9 rounded-[6px]"
              />
              {fieldErrors.password && (
                <p id="emp-password-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-role" className="text-xs font-semibold">
                Peran Akses (RBAC) <span className="text-danger">*</span>
              </Label>
              <Select
                name="role"
                value={form.role}
                onValueChange={(val) => onFieldChange('role', val)}
              >
                <SelectTrigger
                  id="emp-role"
                  aria-invalid={Boolean(fieldErrors.role)}
                  aria-describedby={fieldErrors.role ? 'emp-role-error' : undefined}
                  className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                >
                  <SelectValue placeholder="Pilih Peran" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="employee">Pegawai</SelectItem>
                    <SelectItem value="manager">Manajer</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
              {fieldErrors.role && (
                <p id="emp-role-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.role}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-status" className="text-xs font-semibold">
                Status Keaktifan <span className="text-danger">*</span>
              </Label>
              <Select
                name="status"
                value={form.status}
                onValueChange={(val) => onFieldChange('status', val)}
              >
                <SelectTrigger
                  id="emp-status"
                  aria-invalid={Boolean(fieldErrors.status)}
                  aria-describedby={fieldErrors.status ? 'emp-status-error' : undefined}
                  className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                >
                  <SelectValue placeholder="Pilih Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="active">Aktif</SelectItem>
                    <SelectItem value="inactive">Nonaktif</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
              {fieldErrors.status && (
                <p id="emp-status-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.status}
                </p>
              )}
            </div>
          </div>
        </div>
      </form>
    </FormSheet>
  );
}
