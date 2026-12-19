import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { toApiDate, toISODateLocal } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { competencyService } from '@/services/competencyService';
import { departmentService } from '@/services/departmentService';
import { employeeService } from '@/services/employeeService';
import {
  DEFAULT_COMPETENCY_SUMMARY,
  emptyAssessmentForm,
} from './competencyUtils';

export function useCompetenciesController({ isEmployeeMode }) {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [assessments, setAssessments] = useState([]);
  const [summary, setSummary] = useState(DEFAULT_COMPETENCY_SUMMARY);

  const [competencies, setCompetencies] = useState([]);
  const [allCompetencies, setAllCompetencies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);

  // Assessment filters
  const [search, setSearch] = useState('');
  const [gapStatusFilter, setGapStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [competencyFilter, setCompetencyFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  // Catalog filters (Admin/Manager)
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState('');

  // Detail Sheet state
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState(null);

  // Create / Edit Assessment Sheet state
  const [assessmentSheetOpen, setAssessmentSheetOpen] = useState(false);
  const [editingAssessment, setEditingAssessment] = useState(null);
  const [assessmentForm, setAssessmentForm] = useState(() =>
    emptyAssessmentForm([], [], isEmployeeMode)
  );
  const [assessmentFormError, setAssessmentFormError] = useState('');
  const [assessmentSubmitting, setAssessmentSubmitting] = useState(false);

  // Delete Assessment Dialog state
  const [deletingAssessment, setDeletingAssessment] = useState(null);
  const [deleteAssessmentLoading, setDeleteAssessmentLoading] = useState(false);

  const loadAllData = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    const hasCatalogQuery = Boolean(catalogSearch.trim() || catalogCategoryFilter);

    try {
      const [
        assessmentRes,
        filteredCatalogRes,
        unfilteredCatalogRes,
        empRes,
        deptRes,
      ] = await Promise.all([
        competencyService.getEmployeeCompetencies({
          search: search.trim(),
          gap_status: gapStatusFilter,
          category: categoryFilter,
          competency_id: competencyFilter,
          department_id: !isEmployeeMode ? departmentFilter : '',
        }),
        competencyService.getCompetencies({
          search: !isEmployeeMode ? catalogSearch.trim() : '',
          category: !isEmployeeMode ? catalogCategoryFilter : '',
        }),
        !isEmployeeMode && hasCatalogQuery
          ? competencyService.getCompetencies()
          : Promise.resolve(null),
        !isEmployeeMode
          ? employeeService.getEmployees({ status: 'active' })
          : Promise.resolve(null),
        !isEmployeeMode ? departmentService.getDepartments() : Promise.resolve(null),
      ]);

      setAssessments(assessmentRes?.employee_competencies || []);
      setSummary(assessmentRes?.summary || DEFAULT_COMPETENCY_SUMMARY);

      const catalogList = filteredCatalogRes?.competencies || [];
      setCompetencies(catalogList);
      setAllCompetencies(unfilteredCatalogRes?.competencies || catalogList);
      setCategories(
        unfilteredCatalogRes?.categories || filteredCatalogRes?.categories || []
      );

      if (!isEmployeeMode) {
        setEmployees(empRes?.employees || []);
        setDepartments(deptRes || []);
      }
    } catch (err) {
      if (!silent) {
        setErrorMsg(
          extractApiError(err, 'Gagal memuat data kompetensi dan kesenjangan pegawai.')
            .message
        );
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [
    search,
    gapStatusFilter,
    categoryFilter,
    competencyFilter,
    departmentFilter,
    catalogSearch,
    catalogCategoryFilter,
    isEmployeeMode,
  ]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }));

  const hasAssessmentFilters = useMemo(
    () =>
      Boolean(
        search.trim() ||
          gapStatusFilter ||
          categoryFilter ||
          competencyFilter ||
          departmentFilter
      ),
    [search, gapStatusFilter, categoryFilter, competencyFilter, departmentFilter]
  );

  const resetAssessmentFilters = useCallback(() => {
    setSearch('');
    setGapStatusFilter('');
    setCategoryFilter('');
    setCompetencyFilter('');
    setDepartmentFilter('');
  }, []);

  const hasCatalogFilters = useMemo(
    () => Boolean(catalogSearch.trim() || catalogCategoryFilter),
    [catalogSearch, catalogCategoryFilter]
  );

  const resetCatalogFilters = useCallback(() => {
    setCatalogSearch('');
    setCatalogCategoryFilter('');
  }, []);

  const employeeOptions = useMemo(() => {
    if (
      editingAssessment?.employee &&
      !employees.some((e) => String(e.id) === String(editingAssessment.employee_id))
    ) {
      return [editingAssessment.employee, ...employees];
    }
    return employees;
  }, [employees, editingAssessment]);

  const catalogOptionsForForm = useMemo(() => {
    if (
      editingAssessment?.competency &&
      !allCompetencies.some(
        (c) => String(c.id) === String(editingAssessment.competency_id)
      )
    ) {
      return [editingAssessment.competency, ...allCompetencies];
    }
    return allCompetencies;
  }, [allCompetencies, editingAssessment]);

  const openDetailSheet = useCallback(async (item) => {
    setSelectedAssessment(item);
    setDetailSheetOpen(true);
    setDetailLoading(true);
    try {
      const detail = await competencyService.getEmployeeCompetency(item.id);
      if (detail) setSelectedAssessment(detail);
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal memuat detail kompetensi pegawai.').message);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openCreateAssessmentSheet = useCallback(() => {
    setEditingAssessment(null);
    setAssessmentForm(emptyAssessmentForm(allCompetencies, employees, isEmployeeMode));
    setAssessmentFormError('');
    setAssessmentSheetOpen(true);
  }, [allCompetencies, employees, isEmployeeMode]);

  const openEditAssessmentSheet = useCallback((item) => {
    setEditingAssessment(item);
    setAssessmentForm({
      employee_id: item.employee_id ? String(item.employee_id) : '',
      competency_id: item.competency_id ? String(item.competency_id) : '',
      current_level: String(item.current_level ?? 3),
      target_level: String(item.target_level ?? 4),
      last_assessed_at: item.last_assessed_at
        ? toApiDate(item.last_assessed_at)
        : toISODateLocal(),
    });
    setAssessmentFormError('');
    setAssessmentSheetOpen(true);
  }, []);

  const handleAssessmentSubmit = async (e) => {
    e.preventDefault();
    setAssessmentFormError('');

    if (!isEmployeeMode && !assessmentForm.employee_id) {
      setAssessmentFormError('Pegawai wajib dipilih.');
      return;
    }
    if (!assessmentForm.competency_id) {
      setAssessmentFormError('Kompetensi wajib dipilih.');
      return;
    }

    setAssessmentSubmitting(true);
    const payload = {
      competency_id: Number(assessmentForm.competency_id),
      current_level: Number(assessmentForm.current_level),
      target_level: Number(assessmentForm.target_level),
      last_assessed_at: toApiDate(assessmentForm.last_assessed_at) || null,
    };
    if (!isEmployeeMode) {
      payload.employee_id = Number(assessmentForm.employee_id);
    }

    try {
      if (editingAssessment) {
        const res = await competencyService.updateEmployeeCompetency(
          editingAssessment.id,
          payload
        );
        toast.success(res.message || 'Penilaian kompetensi pegawai berhasil diperbarui.');
      } else {
        const res = await competencyService.createEmployeeCompetency(payload);
        toast.success(res.message || 'Penilaian kompetensi pegawai berhasil disimpan.');
      }
      setAssessmentSheetOpen(false);
      markWorkspaceMutated('competencies');
      await loadAllData({ silent: true });
    } catch (err) {
      setAssessmentFormError(
        extractApiError(err, 'Gagal menyimpan penilaian kompetensi pegawai.').message
      );
    } finally {
      setAssessmentSubmitting(false);
    }
  };

  const handleConfirmDeleteAssessment = async () => {
    if (!deletingAssessment) return;
    setDeleteAssessmentLoading(true);
    try {
      const targetId = deletingAssessment.id;
      const res = await competencyService.deleteEmployeeCompetency(targetId);
      toast.success(res.message || 'Catatan kompetensi pegawai berhasil dihapus.');
      setDeletingAssessment(null);
      if (selectedAssessment?.id === targetId) {
        setDetailSheetOpen(false);
        setSelectedAssessment(null);
      }
      markWorkspaceMutated('competencies');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(
        extractApiError(err, 'Catatan kompetensi pegawai tidak dapat dihapus.').message
      );
      setDeletingAssessment(null);
    } finally {
      setDeleteAssessmentLoading(false);
    }
  };

  return {
    loading,
    errorMsg,
    loadAllData,
    assessments,
    summary,
    competencies,
    allCompetencies,
    categories,
    departments,
    search,
    setSearch,
    gapStatusFilter,
    setGapStatusFilter,
    categoryFilter,
    setCategoryFilter,
    competencyFilter,
    setCompetencyFilter,
    departmentFilter,
    setDepartmentFilter,
    hasAssessmentFilters,
    resetAssessmentFilters,
    catalogSearch,
    setCatalogSearch,
    catalogCategoryFilter,
    setCatalogCategoryFilter,
    hasCatalogFilters,
    resetCatalogFilters,
    employeeOptions,
    catalogOptionsForForm,
    detailSheetOpen,
    setDetailSheetOpen,
    detailLoading,
    selectedAssessment,
    openDetailSheet,
    assessmentSheetOpen,
    setAssessmentSheetOpen,
    editingAssessment,
    assessmentForm,
    setAssessmentForm,
    assessmentFormError,
    assessmentSubmitting,
    openCreateAssessmentSheet,
    openEditAssessmentSheet,
    handleAssessmentSubmit,
    deletingAssessment,
    setDeletingAssessment,
    deleteAssessmentLoading,
    handleConfirmDeleteAssessment,
  };
}
