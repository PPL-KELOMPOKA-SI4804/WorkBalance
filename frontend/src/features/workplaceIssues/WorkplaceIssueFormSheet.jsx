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
import { Textarea } from '@/components/ui/textarea';
import { FormSheet, IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { AUTO_DEPARTMENT_VALUE, getIssueStatusMeta } from './workplaceIssueMeta';

export function WorkplaceIssueFormSheet({
  open,
  onOpenChange,
  editingIssue,
  issueForm,
  setIssueForm,
  formCategoryOptions,
  departments,
  formError,
  formSubmitting,
  onSubmit,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={editingIssue ? 'Ubah Laporan Masalah' : 'Laporkan Masalah Baru'}
      description="Sampaikan kendala secara jelas dan konstruktif untuk ditindaklanjuti."
      headerBadge={
        editingIssue && (
          <>
            <IssueKeyChip prefix="ISS" id={editingIssue.id} />
            <StatusBadge
              status={getIssueStatusMeta(editingIssue.status).status}
              label={getIssueStatusMeta(editingIssue.status).label}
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
            disabled={formSubmitting}
          >
            Batal
          </Button>
          <Button
            type="submit"
            variant="default"
            form="workplace-issue-form"
            disabled={formSubmitting}
          >
            {formSubmitting && <Spinner data-icon="inline-start" />}
            {formSubmitting
              ? 'Menyimpan...'
              : editingIssue
                ? 'Simpan Perubahan'
                : 'Kirim Laporan'}
          </Button>
        </>
      }
    >
      <form
        id="workplace-issue-form"
        onSubmit={onSubmit}
        className="flex flex-col gap-5"
      >
        <AnimatePresence initial={false}>
          {formError && (
            <motion.div
              key="wi-form-error"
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
          <Label htmlFor="wi-category" className="text-xs font-semibold">
            Kategori Permasalahan <span className="text-danger">*</span>
          </Label>
          <Select
            name="category"
            value={issueForm.category}
            onValueChange={(val) =>
              setIssueForm((prev) => ({ ...prev, category: val }))
            }
          >
            <SelectTrigger id="wi-category" className="h-9 w-full rounded-[6px]">
              <SelectValue placeholder="Pilih Kategori" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {formCategoryOptions.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="wi-department" className="text-xs font-semibold">
            Departemen Terkait
          </Label>
          <Select
            name="department_id"
            value={issueForm.department_id || AUTO_DEPARTMENT_VALUE}
            onValueChange={(val) =>
              setIssueForm((prev) => ({
                ...prev,
                department_id: val === AUTO_DEPARTMENT_VALUE ? '' : val,
              }))
            }
          >
            <SelectTrigger id="wi-department" className="h-9 w-full rounded-[6px]">
              <SelectValue placeholder="Otomatis sesuai departemen saya" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={AUTO_DEPARTMENT_VALUE}>
                  Otomatis sesuai departemen saya
                </SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={String(dept.id)}>
                    <span className="inline-flex items-center gap-2">
                      <span className="font-mono text-xs font-normal text-muted-foreground">
                        {dept.code}
                      </span>
                      <span>{dept.name}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="wi-description" className="text-xs font-semibold">
            Deskripsi Permasalahan <span className="text-danger">*</span>
          </Label>
          <Textarea
            id="wi-description"
            name="description"
            rows={5}
            required
            value={issueForm.description}
            onChange={(e) =>
              setIssueForm((prev) => ({ ...prev, description: e.target.value }))
            }
            placeholder="Jelaskan situasi, dampak terhadap kenyamanan atau beban kerja, serta konteks lokasi/waktu bila relevan..."
            className="rounded-[6px]"
          />
          <p className="text-xs text-muted-foreground tabular-nums">
            Minimal 10 karakter ({issueForm.description.trim().length} karakter tertulis).
          </p>
        </div>
      </form>
    </FormSheet>
  );
}
