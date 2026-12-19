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
import {
  DatePicker,
  FormSheet,
  IssueKeyChip,
  StatusBadge,
} from '@/components/workbalance';
import { AUTO_DEPARTMENT_VALUE, getIncidentStatusMeta } from './safetyIncidentMeta';

export function SafetyIncidentFormSheet({
  open,
  onOpenChange,
  editingIncident,
  incidentForm,
  setIncidentForm,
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
      title={editingIncident ? 'Ubah Laporan Insiden K3' : 'Laporkan Insiden K3'}
      description="Laporkan insiden atau potensi bahaya keselamatan kerja agar segera dimitigasi secara preventif."
      headerBadge={
        editingIncident && (
          <>
            <IssueKeyChip
              prefix="INC"
              id={editingIncident.id}
              tone={editingIncident.severity === 'severe' ? 'danger' : 'neutral'}
            />
            <StatusBadge
              status={getIncidentStatusMeta(editingIncident.status).status}
              label={getIncidentStatusMeta(editingIncident.status).label}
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
            form="safety-incident-form"
            disabled={formSubmitting}
          >
            {formSubmitting && <Spinner data-icon="inline-start" />}
            {formSubmitting
              ? 'Menyimpan...'
              : editingIncident
                ? 'Simpan Perubahan'
                : 'Kirim Laporan K3'}
          </Button>
        </>
      }
    >
      <form
        id="safety-incident-form"
        onSubmit={onSubmit}
        className="flex flex-col gap-5"
      >
        <AnimatePresence initial={false}>
          {formError && (
            <motion.div
              key="si-form-error"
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="si-date" className="text-xs font-semibold">
              Tanggal Kejadian <span className="text-danger">*</span>
            </Label>
            <DatePicker
              id="si-date"
              ariaLabel="Tanggal Kejadian"
              value={incidentForm.incident_date}
              onChange={(val) =>
                setIncidentForm((prev) => ({ ...prev, incident_date: val }))
              }
              className="h-9 rounded-[6px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="si-severity" className="text-xs font-semibold">
              Tingkat Keparahan <span className="text-danger">*</span>
            </Label>
            <Select
              name="severity"
              value={incidentForm.severity}
              onValueChange={(val) =>
                setIncidentForm((prev) => ({ ...prev, severity: val }))
              }
            >
              <SelectTrigger id="si-severity" className="h-9 w-full rounded-[6px]">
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
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="si-location" className="text-xs font-semibold">
            Lokasi Kejadian <span className="text-danger">*</span>
          </Label>
          <Input
            id="si-location"
            value={incidentForm.location}
            onChange={(e) =>
              setIncidentForm((prev) => ({ ...prev, location: e.target.value }))
            }
            placeholder="Contoh: Ruang Server Lantai 3 atau Tangga Darurat Timur"
            className="h-9 rounded-[6px]"
            required
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="si-department" className="text-xs font-semibold">
            Departemen Terkait
          </Label>
          <Select
            name="department_id"
            value={incidentForm.department_id || AUTO_DEPARTMENT_VALUE}
            onValueChange={(val) =>
              setIncidentForm((prev) => ({
                ...prev,
                department_id: val === AUTO_DEPARTMENT_VALUE ? '' : val,
              }))
            }
          >
            <SelectTrigger id="si-department" className="h-9 w-full rounded-[6px]">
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
          <Label htmlFor="si-description" className="text-xs font-semibold">
            Kronologi &amp; Deskripsi Bahaya <span className="text-danger">*</span>
          </Label>
          <Textarea
            id="si-description"
            rows={4}
            required
            value={incidentForm.description}
            onChange={(e) =>
              setIncidentForm((prev) => ({ ...prev, description: e.target.value }))
            }
            placeholder="Jelaskan kondisi bahaya, peralatan terdampak, serta langkah pengamanan awal..."
            className="rounded-[6px]"
          />
          <p className="text-xs text-muted-foreground tabular-nums">
            Minimal 10 karakter ({incidentForm.description.trim().length} karakter tertulis).
          </p>
        </div>
      </form>
    </FormSheet>
  );
}
