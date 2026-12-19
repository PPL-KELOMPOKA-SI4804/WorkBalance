import { ConfirmDialog } from '@/components/workbalance';

export default function TaskDeleteDialog({ task, loading, onCancel, onConfirm }) {
  return (
    <ConfirmDialog
      open={Boolean(task)}
      onOpenChange={(open) => {
        if (!open && !loading) onCancel();
      }}
      title="Hapus Tugas?"
      description={
        task ? (
          <>
            Tugas <span className="font-medium text-foreground">{task.title}</span> akan dihapus
            dari perencanaan.
            {Number(task.assignments_count || 0) > 0 && (
              <span className="mt-2 block rounded-[6px] border border-warning-border bg-warning-subtle px-3 py-2 text-xs text-warning">
                Perhatian: Tugas ini memiliki {task.assignments_count} penugasan terkait.
                Penghapusan akan ditolak jika terdapat penugasan aktif atau catatan work log.
              </span>
            )}
          </>
        ) : undefined
      }
      confirmLabel="Hapus Tugas"
      cancelLabel="Batal"
      variant="destructive"
      loading={loading}
      onConfirm={onConfirm}
    />
  );
}
