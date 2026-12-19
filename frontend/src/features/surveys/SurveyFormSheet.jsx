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
import { FormSheet, IssueKeyChip, MonthPicker } from '@/components/workbalance';

export function SurveyFormSheet({
  open,
  onOpenChange,
  editingSurvey,
  surveyForm,
  setSurveyForm,
  surveyFormError,
  surveySubmitting,
  onSubmit,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={editingSurvey ? 'Ubah Periode Survei' : 'Buat Periode Survei'}
      description="Atur judul, periode bulan, status pembukaan, dan deskripsi survei."
      headerBadge={
        editingSurvey ? (
          <IssueKeyChip prefix="SRV" id={editingSurvey.id} tone="discovery" />
        ) : undefined
      }
      size="md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={surveySubmitting}
          >
            Batal
          </Button>
          <Button
            type="submit"
            variant="default"
            form="survey-form"
            disabled={surveySubmitting}
          >
            {surveySubmitting && <Spinner data-icon="inline-start" />}
            {surveySubmitting
              ? 'Menyimpan...'
              : editingSurvey
                ? 'Simpan Perubahan'
                : 'Buat Survei'}
          </Button>
        </>
      }
    >
      <form
        id="survey-form"
        onSubmit={onSubmit}
        className="flex flex-col gap-5"
      >
        <AnimatePresence initial={false}>
          {surveyFormError && (
            <motion.div
              key="survey-form-error"
              role="alert"
              initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              className="flex items-start gap-2.5 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{surveyFormError}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="survey-title" className="text-xs font-semibold">
            Judul Survei <span className="text-danger">*</span>
          </Label>
          <Input
            id="survey-title"
            name="title"
            type="text"
            required
            maxLength={200}
            value={surveyForm.title}
            onChange={(e) =>
              setSurveyForm((prev) => ({ ...prev, title: e.target.value }))
            }
            placeholder="Contoh: Survei Kondisi Kerja Desember 2026"
            className="h-9 rounded-[6px]"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="survey-period-month" className="text-xs font-semibold">
              Periode Bulan <span className="text-danger">*</span>
            </Label>
            <MonthPicker
              id="survey-period-month"
              ariaLabel="Periode Bulan"
              value={surveyForm.period_month}
              onChange={(val) =>
                setSurveyForm((prev) => ({ ...prev, period_month: val }))
              }
              className="h-9 rounded-[6px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="survey-is-active" className="text-xs font-semibold">
              Status Pengisian <span className="text-danger">*</span>
            </Label>
            <Select
              name="is_active"
              value={surveyForm.is_active ? '1' : '0'}
              onValueChange={(val) =>
                setSurveyForm((prev) => ({ ...prev, is_active: val === '1' }))
              }
            >
              <SelectTrigger
                id="survey-is-active"
                className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
              >
                <SelectValue placeholder="Pilih Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="1">Dibuka (Aktif)</SelectItem>
                  <SelectItem value="0">Ditutup</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="survey-description" className="text-xs font-semibold">
            Deskripsi / Tujuan Survei (Opsional)
          </Label>
          <Textarea
            id="survey-description"
            name="description"
            rows={4}
            maxLength={2000}
            value={surveyForm.description}
            onChange={(e) =>
              setSurveyForm((prev) => ({ ...prev, description: e.target.value }))
            }
            placeholder="Penjelasan singkat mengenai tujuan pengisian survei periode ini..."
            className="rounded-[6px]"
          />
        </div>
      </form>
    </FormSheet>
  );
}
