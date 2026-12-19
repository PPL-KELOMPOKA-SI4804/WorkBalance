import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { extractApiError } from '@/services/api';
import { improvementActionService } from '@/services/improvementActionService';
import { getDefaultDueDate } from './recommendationMeta';

export function useActionMutations({
  routePrefix,
  actDepartmentId,
  actPayload,
  setActPayload,
  loadActions,
  loadRecommendations,
}) {
  const navigate = useNavigate();

  // Create / Adopt FormSheet
  const [createOpen, setCreateOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [adoptingRec, setAdoptingRec] = useState(null);
  const [createForm, setCreateForm] = useState({
    recommendation_id: null,
    department_id: '',
    pic_employee_id: '',
    title: '',
    action_plan: '',
    due_date: getDefaultDueDate(),
    status: 'planned',
    notes: '',
  });

  // Update Progress & NFR-08 Audit Drawer
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailSubmitting, setDetailSubmitting] = useState(false);
  const [selectedAction, setSelectedAction] = useState(null);
  const [movingActionId, setMovingActionId] = useState(null);
  const [updateForm, setUpdateForm] = useState({
    status: 'planned',
    pic_employee_id: '',
    due_date: '',
    notes: '',
  });

  // Delete ConfirmDialog
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const openAdoptModal = useCallback(
    (rec) => {
      const deptId = rec?.department_id ? String(rec.department_id) : '';
      const matchedEmployee = (actPayload?.employees || []).find(
        (emp) => String(emp.department_id) === deptId
      );
      const defaultPic =
        rec?.target_type === 'employee'
          ? String(rec.target_id)
          : matchedEmployee?.id
            ? String(matchedEmployee.id)
            : '';

      setAdoptingRec(rec);
      setCreateForm({
        recommendation_id: rec.id,
        department_id: deptId,
        pic_employee_id: defaultPic,
        title: rec.title || '',
        action_plan: rec.suggested_action || '',
        due_date: getDefaultDueDate(),
        status: 'planned',
        notes: `Diadopsi dari rekomendasi sistem (${rec.trigger_label || rec.trigger_source}).`,
      });
      setCreateOpen(true);
    },
    [actPayload]
  );

  const openManualCreateModal = useCallback(() => {
    const firstDeptId = actDepartmentId || String((actPayload?.departments || [])[0]?.id || '');
    setAdoptingRec(null);
    setCreateForm({
      recommendation_id: null,
      department_id: firstDeptId,
      pic_employee_id: '',
      title: '',
      action_plan: '',
      due_date: getDefaultDueDate(),
      status: 'planned',
      notes: '',
    });
    setCreateOpen(true);
  }, [actDepartmentId, actPayload]);

  const handleCreateSubmit = useCallback(
    async (event) => {
      event.preventDefault();
      if (
        !createForm.department_id ||
        !createForm.pic_employee_id ||
        !createForm.title.trim() ||
        !createForm.action_plan.trim() ||
        !createForm.due_date
      ) {
        toast.error('Lengkapi departemen, pegawai PIC, judul, rencana tindakan, dan tenggat.');
        return;
      }

      setCreateSubmitting(true);
      try {
        await improvementActionService.createImprovementAction({
          recommendation_id: createForm.recommendation_id || undefined,
          department_id: Number(createForm.department_id),
          pic_employee_id: Number(createForm.pic_employee_id),
          title: createForm.title.trim(),
          action_plan: createForm.action_plan.trim(),
          due_date: createForm.due_date,
          status: createForm.status,
          notes: createForm.notes.trim() || undefined,
        });

        toast.success(
          createForm.recommendation_id
            ? 'Rekomendasi berhasil diadopsi menjadi rencana tindak lanjut.'
            : 'Rencana tindak lanjut manual berhasil ditambahkan.'
        );
        setCreateOpen(false);
        markWorkspaceMutated('improvement-actions');
        await Promise.all([
          loadActions({ silent: true }),
          loadRecommendations({ silent: true }),
        ]);
        if (createForm.recommendation_id) {
          navigate(`${routePrefix}/improvement-actions`);
        }
      } catch (err) {
        toast.error(extractApiError(err, 'Gagal menyimpan rencana tindak lanjut perbaikan.').message);
      } finally {
        setCreateSubmitting(false);
      }
    },
    [createForm, loadActions, loadRecommendations, navigate, routePrefix]
  );

  const handleOpenDetail = useCallback(async (actionRow) => {
    setSelectedAction(actionRow);
    setUpdateForm({
      status: actionRow.status || 'planned',
      pic_employee_id: String(actionRow.pic_employee_id || ''),
      due_date: actionRow.due_date || '',
      notes: '',
    });
    setDetailOpen(true);

    setDetailLoading(true);
    try {
      const detail = await improvementActionService.getImprovementAction(actionRow.id);
      if (detail?.improvement_action) {
        setSelectedAction(detail.improvement_action);
        setUpdateForm({
          status: detail.improvement_action.status || 'planned',
          pic_employee_id: String(detail.improvement_action.pic_employee_id || ''),
          due_date: detail.improvement_action.due_date || '',
          notes: '',
        });
      }
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal memuat riwayat audit tindak lanjut.').message);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleUpdateSubmit = useCallback(
    async (event) => {
      event.preventDefault();
      if (!selectedAction) return;

      setDetailSubmitting(true);
      try {
        const res = await improvementActionService.updateImprovementAction(selectedAction.id, {
          status: updateForm.status,
          pic_employee_id: updateForm.pic_employee_id
            ? Number(updateForm.pic_employee_id)
            : undefined,
          due_date: updateForm.due_date || undefined,
          notes: updateForm.notes.trim() || undefined,
        });

        if (res?.data?.improvement_action) {
          setSelectedAction(res.data.improvement_action);
          setUpdateForm((prev) => ({
            ...prev,
            status: res.data.improvement_action.status,
            notes: '',
          }));
        }

        markWorkspaceMutated('improvement-actions');
        toast.success('Progres tindak lanjut diperbarui dan tercatat ke jejak audit.');
        await loadActions({ silent: true });
      } catch (err) {
        toast.error(extractApiError(err, 'Gagal memperbarui progres tindak lanjut.').message);
      } finally {
        setDetailSubmitting(false);
      }
    },
    [loadActions, selectedAction, updateForm]
  );

  const handleMoveActionStatus = useCallback(
    async (actionRow, nextStatus) => {
      if (!actionRow || actionRow.status === nextStatus) return;

      const previousStatus = actionRow.status;
      const previousUpdatesCount = actionRow.updates_count;
      const nextUpdatesCount = Number(previousUpdatesCount || 0) + 1;

      const applyPatch = (statusValue, countValue) => {
        setActPayload((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            improvement_actions: (prev.improvement_actions || []).map((item) =>
              item.id === actionRow.id
                ? { ...item, status: statusValue, updates_count: countValue }
                : item
            ),
          };
        });
        setSelectedAction((prev) =>
          prev?.id === actionRow.id
            ? { ...prev, status: statusValue, updates_count: countValue }
            : prev
        );
      };

      setMovingActionId(actionRow.id);
      applyPatch(nextStatus, nextUpdatesCount);

      try {
        await improvementActionService.updateImprovementAction(actionRow.id, {
          status: nextStatus,
          notes: 'Status diperbarui melalui papan Kanban.',
        });
        markWorkspaceMutated('improvement-actions');
        toast.success('Status tindak lanjut diperbarui dan tercatat ke jejak audit.');
        await loadActions({ silent: true });
      } catch (err) {
        applyPatch(previousStatus, previousUpdatesCount);
        toast.error(extractApiError(err, 'Gagal memperbarui status tindak lanjut.').message);
      } finally {
        setMovingActionId(null);
      }
    },
    [loadActions, setActPayload]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await improvementActionService.deleteImprovementAction(deleteTarget.id);
      markWorkspaceMutated('improvement-actions');
      toast.success('Rencana tindak lanjut berhasil dihapus.');
      setDeleteTarget(null);
      if (selectedAction?.id === deleteTarget.id) {
        setDetailOpen(false);
        setSelectedAction(null);
      }
      await Promise.all([
        loadActions({ silent: true }),
        loadRecommendations({ silent: true }),
      ]);
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal menghapus rencana tindak lanjut.').message);
    } finally {
      setDeleteLoading(false);
    }
  }, [deleteTarget, loadActions, loadRecommendations, selectedAction]);

  return {
    createOpen,
    setCreateOpen,
    createSubmitting,
    adoptingRec,
    createForm,
    setCreateForm,
    openAdoptModal,
    openManualCreateModal,
    handleCreateSubmit,
    detailOpen,
    setDetailOpen,
    detailLoading,
    detailSubmitting,
    selectedAction,
    movingActionId,
    updateForm,
    setUpdateForm,
    handleOpenDetail,
    handleUpdateSubmit,
    handleMoveActionStatus,
    deleteTarget,
    setDeleteTarget,
    deleteLoading,
    handleConfirmDelete,
  };
}
