import { ArrowRight, Clock, ListChecks, Trash2 } from 'lucide-react';
import { formatDate, formatDateTime } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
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
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import {
  DatePicker,
  FormSheet,
  IssueKeyChip,
  StatusBadge,
} from '@/components/workbalance';
import { ACTION_STATUS_OPTIONS } from './recommendationMeta';

export default function ActionDetailSheet({
  open,
  onOpenChange,
  action,
  loading,
  submitting,
  updateForm,
  onUpdateFormChange,
  employees,
  onSubmit,
  onDelete,
}) {
  return (
    <FormSheet
      open={open && Boolean(action)}
      onOpenChange={onOpenChange}
      title={action?.title || 'Progres & Jejak Audit'}
      description={
        action
          ? `${action.department?.name || '-'} · PIC ${action.pic_employee?.full_name || '-'}`
          : ''
      }
      headerBadge={
        action && (
          <>
            <IssueKeyChip
              prefix="ACT"
              id={action.id}
              icon={ListChecks}
              tone="info"
            />
            <StatusBadge status={action.status} />
            {action.is_overdue && (
              <StatusBadge tone="danger" label="Melewati Tenggat" appearance="bold" />
            )}
          </>
        )
      }
      metaTitle="Detail Tindak Lanjut"
      metaPanel={
        action && (
          <div className="flex flex-col gap-4 text-xs">
            <dl className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Departemen</dt>
                <dd className="flex items-center gap-1.5 text-right font-medium text-foreground">
                  {action.department?.code && (
                    <IssueKeyChip code={action.department.code} size="sm" />
                  )}
                  <span>{action.department?.name || '-'}</span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">PIC Penanggung Jawab</dt>
                <dd className="flex flex-col items-end gap-0.5 text-right font-medium text-foreground">
                  <span>{action.pic_employee?.full_name || '-'}</span>
                  {action.pic_employee?.employee_code && (
                    <IssueKeyChip code={action.pic_employee.employee_code} size="sm" />
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Tenggat Waktu</dt>
                <dd className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                  <Clock className="size-3.5 text-muted-foreground" />
                  {formatDate(action.due_date)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Sumber</dt>
                <dd>
                  <StatusBadge
                    tone={action.recommendation_id ? 'discovery' : 'neutral'}
                    label={action.recommendation_id ? 'Rekomendasi' : 'Manual'}
                  />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Catatan Audit</dt>
                <dd className="font-mono font-semibold text-foreground tabular-nums">
                  {action.updates?.length ?? action.updates_count ?? 0} entri
                </dd>
              </div>
            </dl>

            <Separator />

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full text-danger hover:bg-danger-subtle hover:text-danger"
              onClick={() => onDelete(action)}
            >
              <Trash2 className="size-3.5" />
              Hapus Rencana Ini
            </Button>
          </div>
        )
      }
    >
      {action && (
        <div className="flex flex-col gap-5 pb-4">
          <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4 text-xs">
            <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Rencana Tindakan Konkret
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-foreground">
              {action.action_plan}
            </p>
            {action.recommendation && (
              <p className="mt-2 text-muted-foreground">
                Sumber Rekomendasi: {action.recommendation.title}
              </p>
            )}
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Perbarui Progres Tindak Lanjut
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="upd-status">Status Terbaru</Label>
                <Select
                  value={updateForm.status}
                  onValueChange={(val) => onUpdateFormChange((prev) => ({ ...prev, status: val }))}
                >
                  <SelectTrigger id="upd-status" className="h-9 w-full rounded-[6px] data-[size=default]:h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {ACTION_STATUS_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="upd-due-date">Tenggat Waktu</Label>
                <DatePicker
                  id="upd-due-date"
                  value={updateForm.due_date}
                  onChange={(val) => onUpdateFormChange((prev) => ({ ...prev, due_date: val }))}
                  className="h-9 rounded-[6px]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="upd-pic">PIC Penanggung Jawab</Label>
              <Select
                value={updateForm.pic_employee_id}
                onValueChange={(val) =>
                  onUpdateFormChange((prev) => ({ ...prev, pic_employee_id: val }))
                }
              >
                <SelectTrigger id="upd-pic" className="h-9 w-full rounded-[6px] data-[size=default]:h-9">
                  <SelectValue placeholder="Pilih pegawai PIC" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {employees.map((emp) => (
                      <SelectItem key={emp.id} value={String(emp.id)}>
                        {emp.employee_code} - {emp.full_name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="upd-notes">Catatan Pembaruan (Jejak Audit NFR-08)</Label>
              <Textarea
                id="upd-notes"
                value={updateForm.notes}
                onChange={(e) => onUpdateFormChange((prev) => ({ ...prev, notes: e.target.value }))}
                rows={2}
                placeholder="Tuliskan hasil progres, kendala, atau verifikasi penyelesaian..."
                className="rounded-[6px]"
              />
            </div>

            <Button type="submit" variant="default" className="w-full" disabled={submitting}>
              {submitting && <Spinner className="size-4" />}
              Simpan Pembaruan
            </Button>
          </form>

          <Separator />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Jejak Audit Perubahan (NFR-08)
              </h3>
              <Badge variant="outline" className="tabular-nums">
                {action.updates?.length ?? 0} entri
              </Badge>
            </div>

            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((n) => (
                  <Skeleton key={n} className="h-14 w-full rounded-[6px]" />
                ))}
              </div>
            ) : !action.updates || action.updates.length === 0 ? (
              <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3 text-xs text-muted-foreground">
                Belum ada catatan riwayat perubahan pada tindakan ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {action.updates.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-[6px] border border-border bg-[var(--ds-surface-raised)] p-3.5 text-xs shadow-[var(--ds-shadow-raised)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {log.previous_status ? (
                          <>
                            <StatusBadge status={log.previous_status} />
                            <ArrowRight className="size-3.5 text-muted-foreground" />
                          </>
                        ) : (
                          <StatusBadge tone="info" label="Dibuat" />
                        )}
                        <StatusBadge status={log.new_status} />
                      </div>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {formatDateTime(log.created_at)}
                      </span>
                    </div>
                    {log.notes && (
                      <p className="mt-2 leading-relaxed text-foreground">{log.notes}</p>
                    )}
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      Oleh: {log.updater?.full_name || '-'} ({log.updater?.employee_code || '-'})
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </FormSheet>
  );
}
