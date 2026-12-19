import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle } from 'lucide-react';
import { formatMonth } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { FormSheet, IssueKeyChip } from '@/components/workbalance';
import { Nfr02PrivacyCue } from './Nfr02PrivacyCue';
import { WLB_LIKERT_LABELS, WORKLOAD_LIKERT_LABELS } from './surveyMeta';

export function SurveyResponseSheet({
  open,
  onOpenChange,
  respondingSurvey,
  responseForm,
  setResponseForm,
  responseFormError,
  responseSubmitting,
  onSubmit,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <FormSheet
      open={open && Boolean(respondingSurvey)}
      onOpenChange={onOpenChange}
      title={
        respondingSurvey?.my_response
          ? 'Perbarui Jawaban Survei'
          : 'Isi Survei Kondisi Kerja'
      }
      description={
        respondingSurvey
          ? `${respondingSurvey.title} (${formatMonth(respondingSurvey.period_month)})`
          : undefined
      }
      headerBadge={
        respondingSurvey ? (
          <IssueKeyChip prefix="SRV" id={respondingSurvey.id} tone="discovery" />
        ) : undefined
      }
      size="md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={responseSubmitting}
          >
            Batal
          </Button>
          <Button
            type="submit"
            variant="default"
            form="survey-response-form"
            disabled={responseSubmitting}
          >
            {responseSubmitting && <Spinner data-icon="inline-start" />}
            {responseSubmitting
              ? 'Mengirim...'
              : respondingSurvey?.my_response
                ? 'Perbarui Jawaban'
                : 'Kirim Jawaban'}
          </Button>
        </>
      }
    >
      {respondingSurvey && (
        <form
          id="survey-response-form"
          onSubmit={onSubmit}
          className="flex flex-col gap-6"
        >
          <div className="flex flex-col gap-2">
            <div className="flex items-center">
              <Nfr02PrivacyCue isEmployee />
            </div>
            {respondingSurvey.description && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {respondingSurvey.description}
              </p>
            )}
          </div>

          <AnimatePresence initial={false}>
            {responseFormError && (
              <motion.div
                key="response-form-error"
                role="alert"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                className="flex items-start gap-2.5 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{responseFormError}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col gap-3">
            <p
              id="survey-wlb-label"
              className="text-sm leading-snug font-medium text-foreground"
            >
              1. Keseimbangan Kehidupan &amp; Pekerjaan (Work-Life Balance)
            </p>
            <ToggleGroup
              type="single"
              aria-labelledby="survey-wlb-label"
              value={String(responseForm.work_life_balance_score)}
              onValueChange={(val) => {
                if (val) {
                  setResponseForm((prev) => ({
                    ...prev,
                    work_life_balance_score: Number(val),
                  }));
                }
              }}
              variant="outline"
              spacing={2}
              className="grid w-full grid-cols-5"
            >
              {[1, 2, 3, 4, 5].map((score) => (
                <ToggleGroupItem
                  key={score}
                  value={String(score)}
                  className="h-9 rounded-[6px] text-sm font-semibold tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-primary/30 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                >
                  {score}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <Progress
              value={(Number(responseForm.work_life_balance_score) / 5) * 100}
              className="h-1.5"
            />
            <p className="text-xs font-medium text-primary">
              {WLB_LIKERT_LABELS[responseForm.work_life_balance_score]}
            </p>
          </div>

          <Separator />

          <div className="flex flex-col gap-3">
            <p
              id="survey-workload-label"
              className="text-sm leading-snug font-medium text-foreground"
            >
              2. Persepsi Beban Kerja Saat Ini (Workload Perception)
            </p>
            <ToggleGroup
              type="single"
              aria-labelledby="survey-workload-label"
              value={String(responseForm.workload_perception_score)}
              onValueChange={(val) => {
                if (val) {
                  setResponseForm((prev) => ({
                    ...prev,
                    workload_perception_score: Number(val),
                  }));
                }
              }}
              variant="outline"
              spacing={2}
              className="grid w-full grid-cols-5"
            >
              {[1, 2, 3, 4, 5].map((score) => (
                <ToggleGroupItem
                  key={score}
                  value={String(score)}
                  className="h-9 rounded-[6px] text-sm font-semibold tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-primary/30 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                >
                  {score}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <Progress
              value={(Number(responseForm.workload_perception_score) / 5) * 100}
              className="h-1.5"
            />
            <p className="text-xs font-medium text-foreground">
              {WORKLOAD_LIKERT_LABELS[responseForm.workload_perception_score]}
            </p>
          </div>

          <Separator />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="survey-response-comments" className="text-xs font-semibold">
              Catatan atau Masukan Tambahan (Opsional &amp; Rahasia)
            </Label>
            <Textarea
              id="survey-response-comments"
              name="comments"
              rows={4}
              maxLength={1000}
              value={responseForm.comments}
              onChange={(e) =>
                setResponseForm((prev) => ({ ...prev, comments: e.target.value }))
              }
              placeholder="Bagikan pengalaman kerja, masukan distribusi tugas, atau kendala waktu istirahat..."
              className="rounded-[6px]"
            />
          </div>
        </form>
      )}
    </FormSheet>
  );
}
