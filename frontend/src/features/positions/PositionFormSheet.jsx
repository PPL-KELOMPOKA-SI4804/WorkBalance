import { AlertCircle } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { FormSheet, IssueKeyChip } from '@/components/workbalance';
import { COMMON_LEVELS } from './positionMeta';

export default function PositionFormSheet({
  open,
  onOpenChange,
  editingPosition,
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
      title={editingPosition ? 'Ubah Jabatan' : 'Tambah Jabatan'}
      description={
        editingPosition
          ? `Perbarui informasi nama jabatan, level, atau deskripsi untuk ${editingPosition.title}.`
          : 'Tambahkan posisi atau jabatan baru ke struktur organisasi.'
      }
      headerBadge={
        editingPosition ? <IssueKeyChip prefix="POS" id={editingPosition.id} /> : undefined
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
            form="position-form"
            disabled={submitting}
          >
            {submitting && <Spinner data-icon="inline-start" />}
            {submitting
              ? 'Menyimpan...'
              : editingPosition
                ? 'Simpan Perubahan'
                : 'Simpan Jabatan'}
          </Button>
        </>
      }
    >
      <form id="position-form" onSubmit={onSubmit} className="flex flex-col gap-5">
        <AnimatePresence initial={false}>
          {formError && (
            <motion.div
              key="position-form-error"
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
            <Label htmlFor="pos-title" className="text-xs font-semibold">
              Nama Jabatan <span className="text-danger">*</span>
            </Label>
            <Input
              id="pos-title"
              name="title"
              type="text"
              required
              maxLength={150}
              value={form.title}
              onChange={(e) => onFieldChange('title', e.target.value)}
              placeholder="Contoh: Senior Software Engineer"
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? 'pos-title-error' : undefined}
              className="h-9 rounded-[6px]"
            />
            {fieldErrors.title && (
              <p id="pos-title-error" role="alert" className="text-xs text-danger">
                {fieldErrors.title}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="pos-level" className="text-xs font-semibold">
              Level Jabatan <span className="text-danger">*</span>
            </Label>
            <Input
              id="pos-level"
              name="level"
              type="text"
              required
              maxLength={50}
              value={form.level}
              onChange={(e) => onFieldChange('level', e.target.value)}
              placeholder="Contoh: Staff, Senior, Lead, Manager"
              aria-invalid={Boolean(fieldErrors.level)}
              aria-describedby={fieldErrors.level ? 'pos-level-error' : undefined}
              className="h-9 rounded-[6px]"
            />
            {fieldErrors.level && (
              <p id="pos-level-error" role="alert" className="text-xs text-danger">
                {fieldErrors.level}
              </p>
            )}
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Pilihan cepat level jabatan"
            >
              {COMMON_LEVELS.map((preset) => {
                const selected = form.level.trim().toLowerCase() === preset.toLowerCase();
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onFieldChange('level', preset)}
                    className={`rounded-[6px] border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'border-info-border bg-info-subtle text-info'
                        : 'border-border bg-muted text-muted-foreground hover:border-hover-border hover:bg-hover-surface hover:text-foreground'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <Separator />

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="pos-description" className="text-xs font-semibold">
            Deskripsi Tanggung Jawab (Opsional)
          </Label>
          <Textarea
            id="pos-description"
            name="description"
            rows={3}
            maxLength={1000}
            value={form.description}
            onChange={(e) => onFieldChange('description', e.target.value)}
            placeholder="Ringkasan ruang lingkup peran dan tanggung jawab jabatan..."
            aria-invalid={Boolean(fieldErrors.description)}
            aria-describedby={fieldErrors.description ? 'pos-description-error' : undefined}
            className="rounded-[6px]"
          />
          {fieldErrors.description && (
            <p id="pos-description-error" role="alert" className="text-xs text-danger">
              {fieldErrors.description}
            </p>
          )}
        </div>
      </form>
    </FormSheet>
  );
}
