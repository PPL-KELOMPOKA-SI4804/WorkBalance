import { ConfirmDialog } from '@/components/workbalance';

export default function EmployeeDeleteDialogs({
  deletingEmployee,
  deleteEmployeeLoading,
  onCancelEmployeeDelete,
  onConfirmEmployeeDelete,
  deletingType,
  deleteTypeLoading,
  onCancelTypeDelete,
  onConfirmTypeDelete,
}) {
  return (
    <>
      <ConfirmDialog
        open={Boolean(deletingEmployee)}
        onOpenChange={(open) => {
          if (!open && !deleteEmployeeLoading) onCancelEmployeeDelete();
        }}
        title="Hapus Pegawai?"
        description={
          deletingEmployee ? (
            <>
              Data pegawai{' '}
              <span className="font-semibold text-foreground">{deletingEmployee.full_name}</span> (
              <span className="font-mono font-normal tabular-nums">
                {deletingEmployee.employee_code}
              </span>
              ) beserta akun login terkait akan dihapus secara permanen.
              <span className="mt-2.5 block rounded-[6px] border border-warning-border bg-warning-subtle px-3.5 py-2.5 text-xs text-warning">
                Catatan: Pegawai yang sudah memiliki riwayat kerja, lembur, survei, atau audit akan
                otomatis ditolak penghapusannya. Gunakan status Nonaktif apabila hanya menonaktifkan
                akses.
              </span>
            </>
          ) : undefined
        }
        confirmLabel="Hapus Pegawai"
        variant="destructive"
        loading={deleteEmployeeLoading}
        onConfirm={onConfirmEmployeeDelete}
      />

      <ConfirmDialog
        open={Boolean(deletingType)}
        onOpenChange={(open) => {
          if (!open && !deleteTypeLoading) onCancelTypeDelete();
        }}
        title="Hapus Jenis Kepegawaian?"
        description={
          deletingType ? (
            <>
              Anda akan menghapus kategori{' '}
              <span className="font-semibold text-foreground">{deletingType.name}</span>.
              {Number(deletingType.employees_count || 0) > 0 && (
                <span className="mt-2.5 block rounded-[6px] border border-warning-border bg-warning-subtle px-3.5 py-2.5 text-xs text-warning tabular-nums">
                  Perhatian: Jenis kepegawaian ini masih digunakan oleh{' '}
                  {deletingType.employees_count} pegawai. Sistem akan menolak penghapusan untuk
                  menjaga integritas data.
                </span>
              )}
            </>
          ) : undefined
        }
        confirmLabel="Hapus"
        variant="destructive"
        loading={deleteTypeLoading}
        onConfirm={onConfirmTypeDelete}
      />
    </>
  );
}
