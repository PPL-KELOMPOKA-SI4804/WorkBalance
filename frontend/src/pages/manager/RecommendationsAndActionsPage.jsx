import { useMemo } from 'react';
import { Plus, ShieldCheck, Sparkles } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { ConfirmDialog } from '@/components/workbalance';
import ActionDetailSheet from '@/features/recommendations/ActionDetailSheet';
import CreateActionFormSheet from '@/features/recommendations/CreateActionFormSheet';
import ImprovementActionsTabSection from '@/features/recommendations/ImprovementActionsTabSection';
import {
  buildActionColumns,
  buildRecommendationColumns,
} from '@/features/recommendations/recommendationColumns';
import RecommendationsKpiGrid from '@/features/recommendations/RecommendationsKpiGrid';
import RecommendationsTabSection from '@/features/recommendations/RecommendationsTabSection';
import { useActionMutations } from '@/features/recommendations/useActionMutations';
import { useRecommendationsData } from '@/features/recommendations/useRecommendationsData';

export default function RecommendationsAndActionsPage({ initialTab = 'recommendations' }) {
  const data = useRecommendationsData({ initialTab });
  const mutations = useActionMutations({
    routePrefix: data.routePrefix,
    actDepartmentId: data.actDepartmentId,
    actPayload: data.actPayload,
    setActPayload: data.setActPayload,
    loadActions: data.loadActions,
    loadRecommendations: data.loadRecommendations,
  });

  const recColumns = useMemo(
    () => buildRecommendationColumns({ onAdopt: mutations.openAdoptModal }),
    [mutations.openAdoptModal]
  );

  const actColumns = useMemo(
    () =>
      buildActionColumns({
        onOpenDetail: mutations.handleOpenDetail,
        onDelete: mutations.setDeleteTarget,
      }),
    [mutations.handleOpenDetail, mutations.setDeleteTarget]
  );

  return (
    <AppShell
      title={data.activeTab === 'actions' ? 'Monitoring Tindak Lanjut' : 'Rekomendasi Tindakan'}
      breadcrumb="Analitik"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={mutations.openManualCreateModal}
            className="h-8"
          >
            <Plus className="size-4" />
            Tambah Rencana Manual
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={data.handleGenerateRecommendations}
            disabled={data.recGenerating}
            className="h-8"
          >
            {data.recGenerating ? <Spinner className="size-4" /> : <Sparkles className="size-4" />}
            {data.recGenerating ? 'Mengevaluasi...' : 'Evaluasi Rekomendasi'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <RecommendationsKpiGrid
          loading={data.initialKpiLoading}
          recSummary={data.recSummary}
          actSummary={data.actSummary}
        />

        {data.activeTab === 'recommendations' ? (
          <RecommendationsTabSection
            columns={recColumns}
            recommendations={data.recommendations}
            departments={data.departments}
            loading={data.recLoading}
            generating={data.recGenerating}
            error={data.recError}
            period={data.recPeriod}
            onPeriodChange={data.setRecPeriod}
            departmentId={data.recDepartmentId}
            onDepartmentIdChange={data.setRecDepartmentId}
            trigger={data.recTrigger}
            onTriggerChange={data.setRecTrigger}
            priority={data.recPriority}
            onPriorityChange={data.setRecPriority}
            adopted={data.recAdopted}
            onAdoptedChange={data.setRecAdopted}
            search={data.recSearch}
            onSearchChange={data.setRecSearch}
            hasFilters={data.hasRecFilters}
            onResetFilters={data.resetRecFilters}
            onRetry={data.loadRecommendations}
            onGenerate={data.handleGenerateRecommendations}
          />
        ) : (
          <ImprovementActionsTabSection
            columns={actColumns}
            actions={data.actions}
            departments={data.departments}
            employees={data.employees}
            loading={data.actLoading}
            error={data.actError}
            viewMode={data.actionsViewMode}
            onViewModeChange={data.setActionsViewMode}
            movingActionId={mutations.movingActionId}
            departmentId={data.actDepartmentId}
            onDepartmentIdChange={data.setActDepartmentId}
            status={data.actStatus}
            onStatusChange={data.setActStatus}
            picId={data.actPicId}
            onPicIdChange={data.setActPicId}
            search={data.actSearch}
            onSearchChange={data.setActSearch}
            hasFilters={data.hasActFilters}
            onResetFilters={data.resetActFilters}
            onRetry={data.loadActions}
            onMoveStatus={mutations.handleMoveActionStatus}
            onOpenDetail={mutations.handleOpenDetail}
            onOpenManualCreate={mutations.openManualCreateModal}
          />
        )}

        <footer className="flex items-start gap-3 rounded-[8px] border border-info-border bg-info-subtle px-4 py-3 text-xs text-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-info" />
          <div className="space-y-1">
            <p className="font-semibold">
              Mesin Aturan Deterministik &amp; Jejak Audit Tindak Lanjut (NFR-07 &amp; NFR-08)
            </p>
            <p className="text-muted-foreground">
              Seluruh rekomendasi dihasilkan secara deterministik oleh aturan ambang batas PRD
              (tanpa AI/ML eksternal). Setiap pembuatan maupun perubahan status tindak lanjut
              perbaikan otomatis tercatat secara kronologis dalam riwayat audit.
            </p>
          </div>
        </footer>
      </div>

      <CreateActionFormSheet
        open={mutations.createOpen}
        onOpenChange={mutations.setCreateOpen}
        adoptingRec={mutations.adoptingRec}
        form={mutations.createForm}
        onFormChange={mutations.setCreateForm}
        departments={data.departments}
        employees={data.employees}
        submitting={mutations.createSubmitting}
        onSubmit={mutations.handleCreateSubmit}
      />

      <ActionDetailSheet
        open={mutations.detailOpen}
        onOpenChange={mutations.setDetailOpen}
        action={mutations.selectedAction}
        loading={mutations.detailLoading}
        submitting={mutations.detailSubmitting}
        updateForm={mutations.updateForm}
        onUpdateFormChange={mutations.setUpdateForm}
        employees={data.employees}
        onSubmit={mutations.handleUpdateSubmit}
        onDelete={mutations.setDeleteTarget}
      />

      <ConfirmDialog
        open={Boolean(mutations.deleteTarget)}
        onOpenChange={(open) => {
          if (!open) mutations.setDeleteTarget(null);
        }}
        title="Hapus Rencana Tindak Lanjut"
        description={
          mutations.deleteTarget
            ? `Hapus rencana "${mutations.deleteTarget.title}" beserta seluruh riwayat auditnya? Jika rencana ini hasil adopsi dan tidak ada rencana lain pada rekomendasi terkait, status rekomendasi akan dikembalikan menjadi belum diadopsi.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        loading={mutations.deleteLoading}
        onConfirm={mutations.handleConfirmDelete}
      />
    </AppShell>
  );
}
