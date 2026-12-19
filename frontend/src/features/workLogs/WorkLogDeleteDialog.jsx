import { ConfirmDialog } from '@/components/workbalance';
import { formatDate, formatHours } from '@/lib/format';

export default function WorkLogDeleteDialog({ log, loading, onCancel, onConfirm }) {
  return (
    <ConfirmDialog
      open={Boolean(log)}
      onOpenChange={(open) => {
        if (!open && !loading) onCancel();
      }}
      title="Hapus Catatan Work Log?"
      description={
        log ? (
          <>
            Anda akan menghapus catatan tanggal{' '}
            <span className="font-medium text-foreground">{formatDate(log.work_date)}</span>{' '}
            berdurasi{' '}
            <span className="font-medium text-foreground tabular-nums">
              {formatHours(log.hours_spent)}
            </span>
            . Tindakan ini akan memperbarui total jam realisasi tugas.
          </>
        ) : undefined
      }
      confirmLabel="Ya, Hapus Catatan"
      cancelLabel="Batal"
      variant="destructive"
      loading={loading}
      onConfirm={onConfirm}
    />
  );
}
