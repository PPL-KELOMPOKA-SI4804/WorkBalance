import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { FormSheet, IssueKeyChip } from '@/components/workbalance';
import { SUGGESTED_CATEGORIES } from './competencyUtils';

export function CatalogFormSheet({
  open,
  onOpenChange,
  editingCatalog,
  form,
  setForm,
  formError,
  submitting,
  onSubmit,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={editingCatalog ? 'Ubah Katalog Kompetensi' : 'Tambah Kompetensi Baru'}
      description="Kelola daftar kompetensi standar yang digunakan untuk pemetaan kesenjangan tim."
      headerBadge={
        editingCatalog && (
          <>
            <IssueKeyChip prefix="CMP" id={editingCatalog.id} />
            <Badge variant="secondary" className="text-xs font-normal">
              {editingCatalog.category || '-'}
            </Badge>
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
            disabled={submitting}
          >
            Batal
          </Button>
          <Button
            type="submit"
            variant="default"
            form="competency-catalog-form"
            disabled={submitting}
          >
            {submitting && <Spinner data-icon="inline-start" />}
            {submitting
              ? 'Menyimpan...'
              : editingCatalog
                ? 'Simpan Perubahan'
                : 'Tambah Kompetensi'}
          </Button>
        </>
      }
    >
      <form
        id="competency-catalog-form"
        onSubmit={onSubmit}
        className="flex flex-col gap-5"
      >
        <AnimatePresence initial={false}>
          {formError && (
            <motion.div
              key="catalog-form-error"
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
          <Label htmlFor="cat-name" className="text-xs font-semibold">
            Nama Kompetensi <span className="text-danger">*</span>
          </Label>
          <Input
            id="cat-name"
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="Contoh: Arsitektur Cloud & Keamanan API"
            className="h-9 rounded-[6px]"
            required
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cat-category" className="text-xs font-semibold">
            Kategori <span className="text-danger">*</span>
          </Label>
          <Input
            id="cat-category"
            value={form.category}
            onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
            placeholder="Contoh: Teknis, Kepemimpinan, Operasional"
            className="h-9 rounded-[6px]"
            required
          />
          <div className="flex flex-wrap gap-1.5 pt-1">
            {SUGGESTED_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, category: cat }))}
                className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-hover-surface hover:text-foreground"
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cat-description" className="text-xs font-semibold">
            Deskripsi
          </Label>
          <Textarea
            id="cat-description"
            rows={3}
            value={form.description}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, description: e.target.value }))
            }
            placeholder="Jelaskan ruang lingkup keterampilan dan indikator penguasaannya..."
            className="rounded-[6px]"
          />
        </div>
      </form>
    </FormSheet>
  );
}
