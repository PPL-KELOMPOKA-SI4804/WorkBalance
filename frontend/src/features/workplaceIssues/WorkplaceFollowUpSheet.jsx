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
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { FormSheet, IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { getIssueStatusMeta } from './workplaceIssueMeta';

export function WorkplaceFollowUpSheet({
  open,
  onOpenChange,
  followUpIssue,
  followUpForm,
  setFollowUpForm,
  followUpError,
  followUpSubmitting,
  onSubmit,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <FormSheet
      open={open && Boolean(followUpIssue)}
      onOpenChange={onOpenChange}
      title="Tindak Lanjut Laporan"
      description={
        followUpIssue
          ? `Pelapor: ${followUpIssue.reporter?.full_name || '-'} · Kategori: ${followUpIssue.category}`
          : undefined
      }
      headerBadge={
        followUpIssue && (
          <>
            <IssueKeyChip prefix="ISS" id={followUpIssue.id} />
            <StatusBadge
              status={getIssueStatusMeta(followUpIssue.status).status}
              label={getIssueStatusMeta(followUpIssue.status).label}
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
            disabled={followUpSubmitting}
          >
            Batal
          </Button>
          <Button
            type="submit"
            variant="default"
            form="workplace-followup-form"
            disabled={followUpSubmitting}
          >
            {followUpSubmitting && <Spinner data-icon="inline-start" />}
            {followUpSubmitting ? 'Menyimpan...' : 'Simpan Tindak Lanjut'}
          </Button>
        </>
      }
    >
      {followUpIssue && (
        <form
          id="workplace-followup-form"
          onSubmit={onSubmit}
          className="flex flex-col gap-5"
        >
          <AnimatePresence initial={false}>
            {followUpError && (
              <motion.div
                key="wi-followup-error"
                role="alert"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                className="flex items-start gap-2.5 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{followUpError}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col gap-1.5 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5">
            <span className="text-xs font-medium text-muted-foreground">
              Ringkasan Laporan
            </span>
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
              {followUpIssue.description}
            </p>
          </div>

          <Separator />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="wi-followup-status" className="text-xs font-semibold">
              Status Penanganan <span className="text-danger">*</span>
            </Label>
            <Select
              name="status"
              value={followUpForm.status}
              onValueChange={(val) =>
                setFollowUpForm((prev) => ({ ...prev, status: val }))
              }
            >
              <SelectTrigger id="wi-followup-status" className="h-9 w-full rounded-[6px]">
                <SelectValue placeholder="Pilih Status Penanganan" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="open">Menunggu (Open)</SelectItem>
                  <SelectItem value="in_progress">
                    Sedang Ditangani (In Progress)
                  </SelectItem>
                  <SelectItem value="resolved">
                    Selesai Ditangani (Resolved)
                  </SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="wi-followup-notes" className="text-xs font-semibold">
              Catatan Tindak Lanjut / Resolusi{' '}
              {followUpForm.status === 'resolved' && (
                <span className="text-danger">*</span>
              )}
            </Label>
            <Textarea
              id="wi-followup-notes"
              name="resolution_notes"
              rows={5}
              value={followUpForm.resolution_notes}
              onChange={(e) =>
                setFollowUpForm((prev) => ({
                  ...prev,
                  resolution_notes: e.target.value,
                }))
              }
              placeholder="Tuliskan langkah penanganan, penjadwalan ulang, atau solusi yang telah diterapkan..."
              className="rounded-[6px]"
            />
            {followUpForm.status === 'resolved' && (
              <p className="text-xs text-muted-foreground">
                Wajib diisi minimal 5 karakter sebelum menandai laporan selesai.
              </p>
            )}
          </div>
        </form>
      )}
    </FormSheet>
  );
}
