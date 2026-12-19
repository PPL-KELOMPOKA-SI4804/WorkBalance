import { ConfirmDialog } from '@/components/workbalance';

export function CompetencyDeleteDialogs({
  deletingAssessment,
  setDeletingAssessment,
  deleteAssessmentLoading,
  onConfirmDeleteAssessment,
  deletingCatalog,
  setDeletingCatalog,
  deleteCatalogLoading,
  onConfirmDeleteCatalog,
}) {
  return (
    <>
      <ConfirmDialog
        open={Boolean(deletingAssessment)}
        onOpenChange={(open) => {
          if (!open) setDeletingAssessment(null);
        }}
        title="Hapus Catatan Kompetensi?"
        description={
          deletingAssessment ? (
            <>
              Penilaian kompetensi{' '}
              <span className="font-semibold text-foreground">
                {deletingAssessment.competency?.name}
              </span>
              {deletingAssessment.employee?.full_name ? (
                <>
                  {' '}
                  milik{' '}
                  <span className="font-semibold text-foreground">
                    {deletingAssessment.employee.full_name}
                  </span>
                </>
              ) : null}{' '}
              akan dihapus.
            </>
          ) : undefined
        }
        confirmLabel={deleteAssessmentLoading ? 'Memproses...' : 'Hapus'}
        loading={deleteAssessmentLoading}
        onConfirm={onConfirmDeleteAssessment}
      />

      <ConfirmDialog
        open={Boolean(deletingCatalog)}
        onOpenChange={(open) => {
          if (!open) setDeletingCatalog(null);
        }}
        title="Hapus Master Kompetensi?"
        description={
          deletingCatalog ? (
            <>
              Kompetensi{' '}
              <span className="font-semibold text-foreground">
                {deletingCatalog.name}
              </span>{' '}
              akan dihapus dari katalog.
              {Number(deletingCatalog.employee_competencies_count ?? 0) > 0 && (
                <span className="mt-2 block text-xs text-danger">
                  Perhatian: Kompetensi ini masih memiliki{' '}
                  {deletingCatalog.employee_competencies_count} catatan penilaian pegawai dan
                  akan ditolak oleh aturan integritas sistem.
                </span>
              )}
            </>
          ) : undefined
        }
        confirmLabel={deleteCatalogLoading ? 'Memproses...' : 'Hapus'}
        loading={deleteCatalogLoading}
        onConfirm={onConfirmDeleteCatalog}
      />
    </>
  );
}
