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
import { FormSheet, IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { getIncidentStatusMeta, getSeverityMeta } from './safetyIncidentMeta';

export function SafetyMitigationSheet({
  open,
  onOpenChange,
  mitigationIncident,
  mitigationForm,
  setMitigationForm,
  mitigationError,
  mitigationSubmitting,
  onSubmit,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <FormSheet
      open={open && Boolean(mitigationIncident)}
      onOpenChange={onOpenChange}
      title="Tindak Lanjut Mitigasi K3"
      description={
        mitigationIncident
          ? `${mitigationIncident.location} · Pelapor: ${mitigationIncident.reporter?.full_name || '-'}`
          : undefined
      }
      headerBadge={
        mitigationIncident && (
          <>
            <IssueKeyChip
              prefix="INC"
              id={mitigationIncident.id}
              tone={mitigationIncident.severity === 'severe' ? 'danger' : 'neutral'}
            />
            <StatusBadge
              status={getIncidentStatusMeta(mitigationIncident.status).status}
              label={getIncidentStatusMeta(mitigationIncident.status).label}
            />
            <StatusBadge
              status={getSeverityMeta(mitigationIncident.severity).status}
              label={getSeverityMeta(mitigationIncident.severity).label}
              appearance={mitigationIncident.severity === 'severe' ? 'bold' : 'subtle'}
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
            disabled={mitigationSubmitting}
          >
            Batal
          </Button>
          <Button
            type="submit"
            variant="default"
            form="safety-mitigation-form"
            disabled={mitigationSubmitting}
          >
            {mitigationSubmitting && <Spinner data-icon="inline-start" />}
            {mitigationSubmitting ? 'Menyimpan...' : 'Simpan Status K3'}
          </Button>
        </>
      }
    >
      {mitigationIncident && (
        <form
          id="safety-mitigation-form"
          onSubmit={onSubmit}
          className="flex flex-col gap-5"
        >
          <AnimatePresence initial={false}>
            {mitigationError && (
              <motion.div
                key="si-mitigation-error"
                role="alert"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                className="flex items-start gap-2.5 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{mitigationError}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5">
            <span className="text-xs font-medium text-muted-foreground">
              Ringkasan Kronologi
            </span>
            <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
              {mitigationIncident.description}
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="si-mitigation-status" className="text-xs font-semibold">
              Status Penanganan K3 <span className="text-danger">*</span>
            </Label>
            <Select
              name="status"
              value={mitigationForm.status}
              onValueChange={(val) =>
                setMitigationForm((prev) => ({ ...prev, status: val }))
              }
            >
              <SelectTrigger
                id="si-mitigation-status"
                className="h-9 w-full rounded-[6px]"
              >
                <SelectValue placeholder="Pilih Status Penanganan" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="reported">Dilaporkan (Reported)</SelectItem>
                  <SelectItem value="investigating">Investigasi (Investigating)</SelectItem>
                  <SelectItem value="resolved">Selesai Dimitigasi (Resolved)</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="si-mitigation-severity" className="text-xs font-semibold">
              Evaluasi Tingkat Keparahan
            </Label>
            <Select
              name="severity"
              value={mitigationForm.severity}
              onValueChange={(val) =>
                setMitigationForm((prev) => ({ ...prev, severity: val }))
              }
            >
              <SelectTrigger
                id="si-mitigation-severity"
                className="h-9 w-full rounded-[6px]"
              >
                <SelectValue placeholder="Pilih Keparahan" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="minor">Ringan (Minor)</SelectItem>
                  <SelectItem value="moderate">Sedang (Moderate)</SelectItem>
                  <SelectItem value="severe">Berat (Severe)</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </form>
      )}
    </FormSheet>
  );
}
