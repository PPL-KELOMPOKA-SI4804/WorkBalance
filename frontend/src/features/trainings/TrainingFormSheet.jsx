import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { DatePicker, FormSheet, IssueKeyChip } from '@/components/workbalance';

export function TrainingFormSheet({
  open,
  onOpenChange,
  editingTraining,
  form,
  setForm,
  formError,
  submitting,
  onSubmit,
  categorySuggestions,
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <FormSheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
      title={editingTraining ? 'Ubah Program Pelatihan' : 'Tambah Program Pelatihan'}
      description={
        editingTraining
          ? `Perbarui detail kurikulum dan jadwal untuk ${editingTraining.title}.`
          : 'Tambahkan program pelatihan baru ke katalog pengembangan kompetensi.'
      }
      headerBadge={
        editingTraining ? <IssueKeyChip prefix="TRN" id={editingTraining.id} /> : undefined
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
            form="training-form"
            disabled={submitting}
          >
            {submitting && <Spinner data-icon="inline-start" />}
            {submitting
              ? 'Menyimpan...'
              : editingTraining
                ? 'Simpan Perubahan'
                : 'Simpan Pelatihan'}
          </Button>
        </>
      }
    >
      <form id="training-form" onSubmit={onSubmit} className="flex flex-col gap-5">
        <AnimatePresence initial={false}>
          {formError && (
            <motion.div
              key="training-form-error"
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="training-title" className="text-xs font-semibold">
              Judul Program Pelatihan <span className="text-danger">*</span>
            </Label>
            <Input
              id="training-title"
              name="title"
              type="text"
              required
              maxLength={200}
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Contoh: Manajemen Beban Kerja & Kepatuhan K3"
              className="h-9 rounded-[6px]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="training-category" className="text-xs font-semibold">
                Kategori <span className="text-danger">*</span>
              </Label>
              <Input
                id="training-category"
                name="category"
                type="text"
                required
                maxLength={100}
                list="training-category-options"
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value }))
                }
                placeholder="Teknis & Rekayasa"
                className="h-9 rounded-[6px]"
              />
              <datalist id="training-category-options">
                {categorySuggestions.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="training-duration" className="text-xs font-semibold">
                Durasi (Jam) <span className="text-danger">*</span>
              </Label>
              <Input
                id="training-duration"
                name="duration_hours"
                type="number"
                required
                min="0.5"
                max="1000"
                step="0.5"
                value={form.duration_hours}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, duration_hours: e.target.value }))
                }
                className="h-9 rounded-[6px] tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="training-provider" className="text-xs font-semibold">
              Penyelenggara / Provider <span className="text-danger">*</span>
            </Label>
            <Input
              id="training-provider"
              name="provider"
              type="text"
              required
              maxLength={150}
              value={form.provider}
              onChange={(e) => setForm((prev) => ({ ...prev, provider: e.target.value }))}
              placeholder="Contoh: WorkBalance Tech Academy"
              className="h-9 rounded-[6px]"
            />
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="training-start-date" className="text-xs font-semibold">
              Tanggal Mulai <span className="text-danger">*</span>
            </Label>
            <DatePicker
              id="training-start-date"
              value={form.start_date}
              onChange={(val) => setForm((prev) => ({ ...prev, start_date: val }))}
              ariaLabel="Tanggal Mulai"
              className="h-9 rounded-[6px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="training-end-date" className="text-xs font-semibold">
              Tanggal Selesai <span className="text-danger">*</span>
            </Label>
            <DatePicker
              id="training-end-date"
              value={form.end_date}
              onChange={(val) => setForm((prev) => ({ ...prev, end_date: val }))}
              ariaLabel="Tanggal Selesai"
              className="h-9 rounded-[6px]"
            />
          </div>
        </div>
      </form>
    </FormSheet>
  );
}
