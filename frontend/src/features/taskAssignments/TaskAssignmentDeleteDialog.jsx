import { ConfirmDialog } from '@/components/workbalance';

export default function TaskAssignmentDeleteDialog({
  assignment,
  loading,
  onCancel,
  onConfirm,
}) {
  return (
    <ConfirmDialog
      open={Boolean(assignment)}
      onOpenChange={(open) => {
        if (!open && !loading) onCancel();
      }}
      title="Hapus Penugasan?"
      description={
        assignment ? (
          <>
            Penugasan <span className="font-medium text-foreground">{assignment.task?.title}</span>{' '}
            untuk <span className="font-medium text-foreground">{assignment.employee?.full_name}</span>{' '}
            akan dihapus.
            {(assignment.status === 'completed' ||
              Number(assignment.work_logs_count || 0) > 0) && (
              <span className="mt-2 block rounded-[6px] border border-warning-border bg-warning-subtle px-3 py-2 text-xs text-warning">
                Perhatian: Penugasan yang sudah selesai atau memiliki riwayat work log akan
                ditolak oleh sistem untuk menjaga integritas data.
              </span>
            )}
          </>
        ) : undefined
      }
      confirmLabel="Hapus Penugasan"
      cancelLabel="Batal"
      variant="destructive"
      loading={loading}
      onConfirm={onConfirm}
    />
  );
}
