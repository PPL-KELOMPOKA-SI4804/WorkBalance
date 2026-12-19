import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { markWorkspaceMutated, useRouteIsActive } from '@/context/WorkspaceShellContext';
import { extractApiError } from '@/services/api';
import { competencyService } from '@/services/competencyService';
import { AssessmentFormSheet } from '@/features/competencies/AssessmentFormSheet';
import { CatalogFormSheet } from '@/features/competencies/CatalogFormSheet';
import { CompetencyAssessmentsTable } from '@/features/competencies/CompetencyAssessmentsTable';
import { CompetencyCatalogTable } from '@/features/competencies/CompetencyCatalogTable';
import {
  buildAssessmentColumns,
  buildCatalogColumns,
} from '@/features/competencies/competencyColumns';
import { CompetencyDeleteDialogs } from '@/features/competencies/CompetencyDeleteDialogs';
import { CompetencyDetailSheet } from '@/features/competencies/CompetencyDetailSheet';
import { CompetencyKpiRow } from '@/features/competencies/CompetencyKpiRow';
import { emptyCatalogForm } from '@/features/competencies/competencyUtils';
import { useCompetenciesController } from '@/features/competencies/useCompetenciesController';

export default function CompetenciesPage({ readOnly = false }) {
  const { user } = useAuth();
  const isEmployeeMode = readOnly || user?.role === 'employee';
  const [searchParams] = useSearchParams();
  const isRouteActive = useRouteIsActive();

  const [activeTab, setActiveTab] = useState(() =>
    !isEmployeeMode && searchParams.get('tab') === 'catalog'
      ? 'catalog'
      : 'assessments'
  );

  useEffect(() => {
    if (isEmployeeMode) {
      setActiveTab('assessments');
      return;
    }
    if (!isRouteActive) return;
    setActiveTab(
      searchParams.get('tab') === 'catalog' ? 'catalog' : 'assessments'
    );
  }, [isEmployeeMode, isRouteActive, searchParams]);

  const ctrl = useCompetenciesController({ isEmployeeMode });
  const {
    loadAllData,
    openEditAssessmentSheet,
    setDeletingAssessment,
  } = ctrl;

  // Catalog Create / Edit / Delete state (Admin/Manager)
  const [catalogSheetOpen, setCatalogSheetOpen] = useState(false);
  const [editingCatalog, setEditingCatalog] = useState(null);
  const [catalogForm, setCatalogForm] = useState(emptyCatalogForm);
  const [catalogFormError, setCatalogFormError] = useState('');
  const [catalogSubmitting, setCatalogSubmitting] = useState(false);
  const [deletingCatalog, setDeletingCatalog] = useState(null);
  const [deleteCatalogLoading, setDeleteCatalogLoading] = useState(false);

  const openCreateCatalogSheet = useCallback(() => {
    setEditingCatalog(null);
    setCatalogForm(emptyCatalogForm());
    setCatalogFormError('');
    setCatalogSheetOpen(true);
  }, []);

  const openEditCatalogSheet = useCallback((item) => {
    setEditingCatalog(item);
    setCatalogForm({
      name: item.name || '',
      category: item.category || '',
      description: item.description || '',
    });
    setCatalogFormError('');
    setCatalogSheetOpen(true);
  }, []);

  const handleCatalogSubmit = async (e) => {
    e.preventDefault();
    setCatalogFormError('');

    if (!catalogForm.name.trim()) {
      setCatalogFormError('Nama kompetensi wajib diisi.');
      return;
    }
    if (!catalogForm.category.trim()) {
      setCatalogFormError('Kategori kompetensi wajib diisi.');
      return;
    }

    setCatalogSubmitting(true);
    const payload = {
      name: catalogForm.name.trim(),
      category: catalogForm.category.trim(),
      description: catalogForm.description.trim() || null,
    };

    try {
      if (editingCatalog) {
        const res = await competencyService.updateCompetency(editingCatalog.id, payload);
        toast.success(res.message || 'Data kompetensi berhasil diperbarui.');
      } else {
        const res = await competencyService.createCompetency(payload);
        toast.success(res.message || 'Kompetensi baru berhasil ditambahkan.');
      }
      setCatalogSheetOpen(false);
      markWorkspaceMutated('competencies');
      await loadAllData({ silent: true });
    } catch (err) {
      setCatalogFormError(
        extractApiError(err, 'Gagal menyimpan data katalog kompetensi.').message
      );
    } finally {
      setCatalogSubmitting(false);
    }
  };

  const handleConfirmDeleteCatalog = async () => {
    if (!deletingCatalog) return;
    setDeleteCatalogLoading(true);
    try {
      const res = await competencyService.deleteCompetency(deletingCatalog.id);
      toast.success(res.message || 'Data kompetensi berhasil dihapus.');
      setDeletingCatalog(null);
      markWorkspaceMutated('competencies');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Kompetensi tidak dapat dihapus.').message);
      setDeletingCatalog(null);
    } finally {
      setDeleteCatalogLoading(false);
    }
  };

  const assessmentColumns = useMemo(
    () =>
      buildAssessmentColumns({
        isEmployeeMode,
        onEdit: openEditAssessmentSheet,
        onDelete: setDeletingAssessment,
      }),
    [isEmployeeMode, openEditAssessmentSheet, setDeletingAssessment]
  );

  const catalogColumns = useMemo(
    () =>
      buildCatalogColumns({
        onEdit: openEditCatalogSheet,
        onDelete: setDeletingCatalog,
      }),
    [openEditCatalogSheet]
  );

  const pageTitle = isEmployeeMode
    ? 'Kompetensi Saya'
    : activeTab === 'catalog'
      ? 'Katalog Kompetensi'
      : 'Kompetensi & Kesenjangan';

  return (
    <AppShell title={pageTitle} breadcrumb="Kesejahteraan">
      <div className="flex flex-col gap-6">
        <CompetencyKpiRow
          loading={ctrl.loading}
          summary={ctrl.summary}
          isEmployeeMode={isEmployeeMode}
        />

        {isEmployeeMode || activeTab === 'assessments' ? (
          <CompetencyAssessmentsTable
            isEmployeeMode={isEmployeeMode}
            columns={assessmentColumns}
            data={ctrl.assessments}
            loading={ctrl.loading}
            error={ctrl.errorMsg}
            onRetry={loadAllData}
            search={ctrl.search}
            onSearchChange={ctrl.setSearch}
            gapStatusFilter={ctrl.gapStatusFilter}
            onGapStatusFilterChange={ctrl.setGapStatusFilter}
            categoryFilter={ctrl.categoryFilter}
            onCategoryFilterChange={ctrl.setCategoryFilter}
            competencyFilter={ctrl.competencyFilter}
            onCompetencyFilterChange={ctrl.setCompetencyFilter}
            departmentFilter={ctrl.departmentFilter}
            onDepartmentFilterChange={ctrl.setDepartmentFilter}
            categories={ctrl.categories}
            allCompetencies={ctrl.allCompetencies}
            departments={ctrl.departments}
            hasFilters={ctrl.hasAssessmentFilters}
            onResetFilters={ctrl.resetAssessmentFilters}
            onRowClick={ctrl.openDetailSheet}
            onCreate={ctrl.openCreateAssessmentSheet}
          />
        ) : (
          <CompetencyCatalogTable
            columns={catalogColumns}
            data={ctrl.competencies}
            loading={ctrl.loading}
            error={ctrl.errorMsg}
            onRetry={loadAllData}
            search={ctrl.catalogSearch}
            onSearchChange={ctrl.setCatalogSearch}
            categoryFilter={ctrl.catalogCategoryFilter}
            onCategoryFilterChange={ctrl.setCatalogCategoryFilter}
            categories={ctrl.categories}
            hasFilters={ctrl.hasCatalogFilters}
            onResetFilters={ctrl.resetCatalogFilters}
            onCreate={openCreateCatalogSheet}
          />
        )}
      </div>

      <CompetencyDetailSheet
        open={ctrl.detailSheetOpen}
        onOpenChange={ctrl.setDetailSheetOpen}
        assessment={ctrl.selectedAssessment}
        loading={ctrl.detailLoading}
        isEmployeeMode={isEmployeeMode}
        onEdit={openEditAssessmentSheet}
      />

      <AssessmentFormSheet
        open={ctrl.assessmentSheetOpen}
        onOpenChange={ctrl.setAssessmentSheetOpen}
        editingAssessment={ctrl.editingAssessment}
        form={ctrl.assessmentForm}
        setForm={ctrl.setAssessmentForm}
        formError={ctrl.assessmentFormError}
        submitting={ctrl.assessmentSubmitting}
        onSubmit={ctrl.handleAssessmentSubmit}
        isEmployeeMode={isEmployeeMode}
        employeeOptions={ctrl.employeeOptions}
        catalogOptions={ctrl.catalogOptionsForForm}
      />

      <CatalogFormSheet
        open={catalogSheetOpen}
        onOpenChange={setCatalogSheetOpen}
        editingCatalog={editingCatalog}
        form={catalogForm}
        setForm={setCatalogForm}
        formError={catalogFormError}
        submitting={catalogSubmitting}
        onSubmit={handleCatalogSubmit}
      />

      <CompetencyDeleteDialogs
        deletingAssessment={ctrl.deletingAssessment}
        setDeletingAssessment={setDeletingAssessment}
        deleteAssessmentLoading={ctrl.deleteAssessmentLoading}
        onConfirmDeleteAssessment={ctrl.handleConfirmDeleteAssessment}
        deletingCatalog={deletingCatalog}
        setDeletingCatalog={setDeletingCatalog}
        deleteCatalogLoading={deleteCatalogLoading}
        onConfirmDeleteCatalog={handleConfirmDeleteCatalog}
      />
    </AppShell>
  );
}
