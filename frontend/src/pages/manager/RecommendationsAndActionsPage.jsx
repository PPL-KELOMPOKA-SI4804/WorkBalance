import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Columns3,
  History,
  Info,
  List,
  ListChecks,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import {
  markWorkspaceMutated,
  useRouteIsActive,
} from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { formatDate, formatDateTime, formatMonth, toISODateLocal } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { improvementActionService } from '@/services/improvementActionService';
import { recommendationService } from '@/services/recommendationService';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  ConfirmDialog,
  DataTable,
  DatePicker,
  FormSheet,
  IssueKeyChip,
  KanbanBoard,
  KpiStatCard,
  MonthPicker,
  StatusBadge,
  TruncatedText,
} from '@/components/workbalance';

const ALL_VALUE = '__all__';

const ACTION_KANBAN_COLUMNS = [
  { id: 'planned', label: 'Direncanakan', tone: 'info', emptyLabel: 'Belum ada rencana baru' },
  { id: 'in_progress', label: 'Ditangani', tone: 'warning', emptyLabel: 'Belum ada tindakan aktif' },
  { id: 'completed', label: 'Selesai', tone: 'success', emptyLabel: 'Belum ada tindakan selesai' },
  { id: 'cancelled', label: 'Dibatalkan', tone: 'neutral', emptyLabel: 'Tidak ada tindakan dibatalkan' },
];

function getDefaultDueDate() {
  const dt = new Date();
  dt.setDate(dt.getDate() + 14);
  return toISODateLocal(dt);
}

export default function RecommendationsAndActionsPage({ initialTab = 'recommendations' }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isRouteActive = useRouteIsActive();
  const routePrefix = location.pathname.startsWith('/admin') ? '/admin' : '/manager';
  const defaultPeriod = useMemo(() => toISODateLocal().slice(0, 7), []);
  const [activeTab, setActiveTab] = useState(() =>
    location.pathname.endsWith('/improvement-actions') ? 'actions' : initialTab
  );

  useEffect(() => {
    if (!isRouteActive) return;
    setActiveTab(
      location.pathname.endsWith('/improvement-actions')
        ? 'actions'
        : 'recommendations'
    );
  }, [isRouteActive, location.pathname]);

  // Recommendations state (FR-20)
  const [recLoading, setRecLoading] = useState(true);
  const [recGenerating, setRecGenerating] = useState(false);
  const [recError, setRecError] = useState('');
  const [recPayload, setRecPayload] = useState(null);
  const [recPeriod, setRecPeriod] = useState(defaultPeriod);
  const [recDepartmentId, setRecDepartmentId] = useState('');
  const [recTrigger, setRecTrigger] = useState('');
  const [recPriority, setRecPriority] = useState('');
  const [recAdopted, setRecAdopted] = useState('');
  const [recSearch, setRecSearch] = useState('');

  // Improvement Actions state (FR-21 & NFR-08)
  const [actLoading, setActLoading] = useState(true);
  const [actError, setActError] = useState('');
  const [actPayload, setActPayload] = useState(null);
  const [actionsViewMode, setActionsViewMode] = useState('list');
  const [movingActionId, setMovingActionId] = useState(null);
  const [actDepartmentId, setActDepartmentId] = useState('');
  const [actStatus, setActStatus] = useState('');
  const [actPicId, setActPicId] = useState('');
  const [actSearch, setActSearch] = useState('');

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
  const [updateForm, setUpdateForm] = useState({
    status: 'planned',
    pic_employee_id: '',
    due_date: '',
    notes: '',
  });

  // Delete ConfirmDialog
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadRecommendations = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setRecLoading(true);
      setRecError('');
    }
    try {
      const data = await recommendationService.getRecommendations({
        period: recPeriod,
        department_id: recDepartmentId,
        trigger_source: recTrigger,
        priority: recPriority,
        is_adopted: recAdopted,
        search: recSearch,
      });
      setRecPayload(data);
    } catch (err) {
      if (!silent) {
        setRecError(extractApiError(err, 'Gagal memuat daftar rekomendasi tindakan.').message);
      }
    } finally {
      if (!silent) {
        setRecLoading(false);
      }
    }
  }, [recPeriod, recDepartmentId, recTrigger, recPriority, recAdopted, recSearch]);

  const loadActions = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setActLoading(true);
      setActError('');
    }
    try {
      const data = await improvementActionService.getImprovementActions({
        department_id: actDepartmentId,
        status: actStatus,
        pic_employee_id: actPicId,
        search: actSearch,
      });
      setActPayload(data);
    } catch (err) {
      if (!silent) {
        setActError(extractApiError(err, 'Gagal memuat rencana tindak lanjut perbaikan.').message);
      }
    } finally {
      if (!silent) {
        setActLoading(false);
      }
    }
  }, [actDepartmentId, actStatus, actPicId, actSearch]);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  useEffect(() => {
    loadActions();
  }, [loadActions]);

  useRefetchOnFocus(() => loadRecommendations({ silent: true }), {
    scope: 'recommendations',
  });
  useRefetchOnFocus(() => loadActions({ silent: true }), {
    scope: 'improvement-actions',
  });

  const handleGenerateRecommendations = async () => {
    setRecGenerating(true);
    try {
      const res = await recommendationService.generateRecommendations({
        period: recPeriod || defaultPeriod,
        department_id: recDepartmentId ? Number(recDepartmentId) : undefined,
      });
      if (res?.data) {
        setRecPayload(res.data);
      }
      markWorkspaceMutated('recommendations');
      const created = res?.data?.generated_count ?? 0;
      const updated = res?.data?.updated_count ?? 0;
      toast.success(
        `Evaluasi aturan selesai: ${created} rekomendasi baru, ${updated} diperbarui.`
      );
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal menjalankan mesin rekomendasi tindakan.').message);
    } finally {
      setRecGenerating(false);
    }
  };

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

  const openManualCreateModal = () => {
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
  };

  const handleCreateSubmit = async (event) => {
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
  };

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

  const handleUpdateSubmit = async (event) => {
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
  };

  const handleMoveActionStatus = useCallback(
    async (actionRow, nextStatus) => {
      if (!actionRow || actionRow.status === nextStatus) return;

      const previousStatus = actionRow.status;
      const previousUpdatesCount = actionRow.updates_count;
      const nextUpdatesCount = Number(previousUpdatesCount || 0) + 1;

      setMovingActionId(actionRow.id);
      setActPayload((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          improvement_actions: (prev.improvement_actions || []).map((item) =>
            item.id === actionRow.id
              ? { ...item, status: nextStatus, updates_count: nextUpdatesCount }
              : item
          ),
        };
      });
      setSelectedAction((prev) =>
        prev?.id === actionRow.id
          ? { ...prev, status: nextStatus, updates_count: nextUpdatesCount }
          : prev
      );

      try {
        await improvementActionService.updateImprovementAction(actionRow.id, {
          status: nextStatus,
          notes: 'Status diperbarui melalui papan Kanban.',
        });
        markWorkspaceMutated('improvement-actions');
        toast.success('Status tindak lanjut diperbarui dan tercatat ke jejak audit.');
        await loadActions({ silent: true });
      } catch (err) {
        setActPayload((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            improvement_actions: (prev.improvement_actions || []).map((item) =>
              item.id === actionRow.id
                ? {
                    ...item,
                    status: previousStatus,
                    updates_count: previousUpdatesCount,
                  }
                : item
            ),
          };
        });
        setSelectedAction((prev) =>
          prev?.id === actionRow.id
            ? {
                ...prev,
                status: previousStatus,
                updates_count: previousUpdatesCount,
              }
            : prev
        );
        toast.error(extractApiError(err, 'Gagal memperbarui status tindak lanjut.').message);
      } finally {
        setMovingActionId(null);
      }
    },
    [loadActions]
  );

  const handleConfirmDelete = async () => {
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
  };

  const resetRecFilters = () => {
    setRecPeriod(defaultPeriod);
    setRecDepartmentId('');
    setRecTrigger('');
    setRecPriority('');
    setRecAdopted('');
    setRecSearch('');
  };

  const resetActFilters = () => {
    setActDepartmentId('');
    setActStatus('');
    setActPicId('');
    setActSearch('');
  };

  const recommendations = useMemo(() => recPayload?.recommendations || [], [recPayload]);
  const recSummary = useMemo(() => recPayload?.summary || {}, [recPayload]);
  const actions = useMemo(() => actPayload?.improvement_actions || [], [actPayload]);
  const actSummary = useMemo(() => actPayload?.summary || {}, [actPayload]);

  const departments = useMemo(
    () => actPayload?.departments || recPayload?.departments || [],
    [actPayload, recPayload]
  );
  const employees = useMemo(() => actPayload?.employees || [], [actPayload]);

  const hasRecFilters =
    Boolean(recDepartmentId) ||
    Boolean(recTrigger) ||
    Boolean(recPriority) ||
    Boolean(recAdopted) ||
    Boolean(recSearch) ||
    recPeriod !== defaultPeriod;

  const hasActFilters =
    Boolean(actDepartmentId) || Boolean(actStatus) || Boolean(actPicId) || Boolean(actSearch);

  const recColumns = useMemo(
    () => [
      {
        accessorFn: (item) => item.target?.name || item.department?.name || '-',
        id: 'target',
        header: 'Target & Departemen',
        size: 215,
        minSize: 150,
        maxSize: 340,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <IssueKeyChip
                  prefix="REC"
                  id={item.id}
                  icon={Sparkles}
                  tone="discovery"
                  size="sm"
                />
                <TruncatedText
                  text={item.target?.name || '-'}
                  className="min-w-0 text-xs font-semibold text-foreground"
                />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <Badge variant="outline" className="text-[11px] font-normal">
                  {item.target_type === 'department' ? 'Departemen' : 'Pegawai'}
                </Badge>
                {(item.department?.code || item.target?.code) && (
                  <IssueKeyChip
                    code={item.department?.code || item.target?.code}
                    size="sm"
                  />
                )}
                {item.period && <span>({formatMonth(item.period)})</span>}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'title',
        id: 'recommendation',
        header: 'Pemicu & Saran Tindakan',
        size: 360,
        minSize: 220,
        maxSize: 520,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="min-w-0 space-y-1">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {item.trigger_label}
              </span>
              <TruncatedText
                text={item.title}
                className="block text-xs font-semibold text-foreground"
              />
              <TruncatedText
                text={item.suggested_action}
                className="block text-xs text-muted-foreground"
              />
            </div>
          );
        },
      },
      {
        accessorKey: 'priority',
        header: 'Prioritas',
        size: 120,
        minSize: 95,
        maxSize: 170,
        cell: ({ row }) => <StatusBadge status={row.original.priority} />,
      },
      {
        accessorFn: (item) => (item.is_adopted ? 'adopted' : 'not_adopted'),
        id: 'adoption',
        header: 'Status Adopsi',
        size: 155,
        minSize: 120,
        maxSize: 210,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex flex-col items-start gap-1">
              <StatusBadge status={item.is_adopted ? 'adopted' : 'not_adopted'} />
              {item.adopted_actions_count > 0 && (
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {item.adopted_actions_count} tindak lanjut
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: 'actions',
        header: 'Aksi',
        enableSorting: false,
        enableResizing: false,
        size: 145,
        minSize: 120,
        maxSize: 175,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <Button
              type="button"
              size="sm"
              variant={item.is_adopted ? 'outline' : 'default'}
              onClick={(event) => {
                event.stopPropagation();
                openAdoptModal(item);
              }}
            >
              <ClipboardCheck className="size-3.5" />
              {item.is_adopted ? 'Tambah Rencana' : 'Adopsi'}
            </Button>
          );
        },
      },
    ],
    [openAdoptModal]
  );

  const actColumns = useMemo(
    () => [
      {
        accessorKey: 'title',
        header: 'Rencana Tindak Lanjut',
        size: 320,
        minSize: 200,
        maxSize: 480,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <IssueKeyChip
                  prefix="ACT"
                  id={item.id}
                  icon={ListChecks}
                  tone="info"
                  size="sm"
                />
                <TruncatedText
                  text={item.title}
                  className="min-w-0 text-xs font-semibold text-foreground"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge
                  tone={item.recommendation_id ? 'discovery' : 'neutral'}
                  label={item.recommendation_id ? 'Rekomendasi' : 'Manual'}
                />
                <TruncatedText
                  text={item.action_plan}
                  className="min-w-0 text-xs text-muted-foreground"
                />
              </div>
            </div>
          );
        },
      },
      {
        accessorFn: (item) => item.pic_employee?.full_name || '-',
        id: 'pic',
        header: 'Departemen & PIC',
        size: 215,
        minSize: 150,
        maxSize: 320,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="min-w-0 space-y-0.5">
              <TruncatedText
                text={item.pic_employee?.full_name || '-'}
                className="block text-xs font-medium text-foreground"
              />
              <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                {item.department?.code && (
                  <IssueKeyChip code={item.department.code} size="sm" />
                )}
                <span className="truncate">{item.department?.name || '-'}</span>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'due_date',
        header: 'Tenggat Waktu',
        size: 145,
        minSize: 115,
        maxSize: 200,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex flex-col items-start gap-1">
              <span className="text-xs font-medium text-foreground tabular-nums">
                {formatDate(item.due_date)}
              </span>
              {item.is_overdue && (
                <StatusBadge tone="danger" label="Terlambat" appearance="bold" />
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'status',
        header: 'Status & Audit',
        size: 150,
        minSize: 120,
        maxSize: 210,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex flex-col items-start gap-1">
              <StatusBadge status={item.status} />
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {item.updates_count ?? 0} catatan audit
              </span>
            </div>
          );
        },
      },
      {
        id: 'actions',
        header: 'Aksi',
        enableSorting: false,
        enableResizing: false,
        size: 185,
        minSize: 165,
        maxSize: 220,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex items-center justify-end gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={(event) => {
                  event.stopPropagation();
                  handleOpenDetail(item);
                }}
              >
                <History className="size-3.5" />
                Progres &amp; Audit
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Hapus ${item.title}`}
                onClick={(event) => {
                  event.stopPropagation();
                  setDeleteTarget(item);
                }}
              >
                <Trash2 className="size-4 text-danger" />
              </Button>
            </div>
          );
        },
      },
    ],
    [handleOpenDetail]
  );

  const initialKpiLoading = recLoading && !recPayload && actLoading && !actPayload;

  const actionsViewSwitcher = (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      spacing={0}
      aria-label="Pilih tampilan tindak lanjut"
      value={actionsViewMode}
      onValueChange={(val) => {
        if (val) setActionsViewMode(val);
      }}
    >
      <ToggleGroupItem value="list" aria-label="Tampilan Daftar">
        <List className="size-3.5" />
        <span>Daftar</span>
      </ToggleGroupItem>
      <ToggleGroupItem value="board" aria-label="Tampilan Papan Kanban">
        <Columns3 className="size-3.5" />
        <span>Papan</span>
      </ToggleGroupItem>
    </ToggleGroup>
  );

  return (
    <AppShell
      title={activeTab === 'actions' ? 'Monitoring Tindak Lanjut' : 'Rekomendasi Tindakan'}
      breadcrumb="Analitik"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openManualCreateModal}
            className="h-8"
          >
            <Plus className="size-4" />
            Tambah Rencana Manual
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={handleGenerateRecommendations}
            disabled={recGenerating}
            className="h-8"
          >
            {recGenerating ? <Spinner className="size-4" /> : <Sparkles className="size-4" />}
            {recGenerating ? 'Mengevaluasi...' : 'Evaluasi Rekomendasi'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {/* Band 1: 4 Shared KPI Cards */}
        {initialKpiLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <Skeleton key={item} className="h-32 rounded-[8px]" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiStatCard
              label="Rekomendasi Terbuka"
              value={recSummary.pending_count ?? 0}
              unit={`dari ${recSummary.total ?? 0}`}
              icon={Sparkles}
              status={(recSummary.pending_count ?? 0) > 0 ? 'warning' : 'good'}
              statusLabel={(recSummary.pending_count ?? 0) > 0 ? 'Perlu Ditinjau' : 'Teradopsi'}
            />
            <KpiStatCard
              label="Prioritas Kritis & Tinggi"
              value={(recSummary.critical_count ?? 0) + (recSummary.high_count ?? 0)}
              unit="rekomendasi"
              icon={AlertTriangle}
              status={
                (recSummary.critical_count ?? 0) + (recSummary.high_count ?? 0) > 0
                  ? 'danger'
                  : 'good'
              }
              statusLabel={
                (recSummary.critical_count ?? 0) > 0
                  ? `${recSummary.critical_count} Kritis`
                  : 'Terkendali'
              }
            />
            <KpiStatCard
              label="Tindak Lanjut Aktif"
              value={(actSummary.planned_count ?? 0) + (actSummary.in_progress_count ?? 0)}
              unit={`${actSummary.overdue_count ?? 0} terlambat`}
              icon={ListChecks}
              status={(actSummary.overdue_count ?? 0) > 0 ? 'warning' : 'info'}
              statusLabel={(actSummary.overdue_count ?? 0) > 0 ? 'Perlu Pantau' : 'Berjalan'}
            />
            <KpiStatCard
              label="Tingkat Penyelesaian"
              value={`${Number(actSummary.completion_rate ?? 0).toFixed(1)}%`}
              unit={`${actSummary.completed_count ?? 0} selesai`}
              icon={CheckCircle2}
              status={Number(actSummary.completion_rate ?? 0) >= 75 ? 'good' : 'needs_attention'}
            />
          </div>
        )}

        {/* Band 2: Active View synced with URL WorkspaceNavTabs */}
        {activeTab === 'recommendations' ? (
          <div className="flex flex-col gap-5">
            <section className="flex flex-wrap items-end justify-between gap-3 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-4 shadow-[var(--ds-shadow-raised)]">
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Periode</span>
                  <MonthPicker
                    value={recPeriod}
                    onChange={(val) => setRecPeriod(val || '')}
                    clearable
                    size="sm"
                    className="w-44"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Departemen</span>
                  <Select
                    value={recDepartmentId || ALL_VALUE}
                    onValueChange={(val) => setRecDepartmentId(val === ALL_VALUE ? '' : val)}
                  >
                    <SelectTrigger className="h-8 w-48 rounded-[6px] text-xs data-[size=default]:h-8">
                      <SelectValue placeholder="Semua Departemen" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={ALL_VALUE}>Semua Departemen</SelectItem>
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={String(dept.id)}>
                            {dept.code} - {dept.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Pemicu Aturan</span>
                  <Select
                    value={recTrigger || ALL_VALUE}
                    onValueChange={(val) => setRecTrigger(val === ALL_VALUE ? '' : val)}
                  >
                    <SelectTrigger className="h-8 w-52 rounded-[6px] text-xs data-[size=default]:h-8">
                      <SelectValue placeholder="Semua Pemicu" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={ALL_VALUE}>Semua Pemicu</SelectItem>
                        <SelectItem value="workload_risk_high">Risiko Beban Tinggi</SelectItem>
                        <SelectItem value="decent_work_lowest_dimension">
                          Dimensi Terendah Decent Work
                        </SelectItem>
                        <SelectItem value="competency_gap">Kesenjangan Kompetensi</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Prioritas</span>
                  <Select
                    value={recPriority || ALL_VALUE}
                    onValueChange={(val) => setRecPriority(val === ALL_VALUE ? '' : val)}
                  >
                    <SelectTrigger className="h-8 w-40 rounded-[6px] text-xs data-[size=default]:h-8">
                      <SelectValue placeholder="Semua Prioritas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={ALL_VALUE}>Semua Prioritas</SelectItem>
                        <SelectItem value="critical">Kritis</SelectItem>
                        <SelectItem value="high">Tinggi</SelectItem>
                        <SelectItem value="medium">Sedang</SelectItem>
                        <SelectItem value="low">Rendah</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Adopsi</span>
                  <Select
                    value={recAdopted || ALL_VALUE}
                    onValueChange={(val) => setRecAdopted(val === ALL_VALUE ? '' : val)}
                  >
                    <SelectTrigger className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8">
                      <SelectValue placeholder="Semua Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                        <SelectItem value="0">Belum Diadopsi</SelectItem>
                        <SelectItem value="1">Sudah Diadopsi</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                {hasRecFilters && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={resetRecFilters}
                    className="h-8"
                  >
                    <RotateCcw className="size-4" />
                    Reset
                  </Button>
                )}
              </div>
            </section>

            {recError && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-danger-border bg-danger-subtle px-4 py-3 text-sm text-danger">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{recError}</span>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={loadRecommendations}>
                  <RotateCcw className="size-3.5" />
                  Coba Lagi
                </Button>
              </div>
            )}

            <DataTable
              title="Daftar Rekomendasi Berbasis Aturan"
              countLabel="rekomendasi"
              columns={recColumns}
              data={recommendations}
              loading={recLoading}
              error={recError}
              onRetry={loadRecommendations}
              searchable
              searchPlaceholder="Cari judul, saran, pegawai, atau departemen..."
              searchValue={recSearch}
              onSearchChange={setRecSearch}
              emptyTitle="Belum ada rekomendasi untuk filter ini"
              emptyDescription="Jalankan Evaluasi Rekomendasi untuk memindai Workload Risk tinggi, dimensi Decent Work terendah, dan gap kompetensi pada periode terpilih."
                emptyAction={
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleGenerateRecommendations}
                    disabled={recGenerating}
                  >
                    <Sparkles className="size-4" />
                    Evaluasi Rekomendasi Sekarang
                  </Button>
                }
              />
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <section className="flex flex-wrap items-end justify-between gap-3 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-4 shadow-[var(--ds-shadow-raised)]">
              <div className="flex flex-wrap items-end gap-3">
                {actionsViewMode === 'board' && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-muted-foreground">Cari Rencana</span>
                    <div className="relative w-56">
                      <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--ds-icon-subtlest)]"
                      />
                      <Input
                        id="actions-board-search"
                        value={actSearch}
                        onChange={(e) => setActSearch(e.target.value)}
                        placeholder="Cari judul atau PIC..."
                        className="h-8 rounded-[6px] pl-8 pr-7 text-xs"
                      />
                      {actSearch && (
                        <button
                          type="button"
                          onClick={() => setActSearch('')}
                          aria-label="Hapus pencarian"
                          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-[4px] p-0.5 text-muted-foreground hover:bg-hover-surface-strong hover:text-foreground"
                        >
                          <X className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Departemen</span>
                  <Select
                    value={actDepartmentId || ALL_VALUE}
                    onValueChange={(val) => setActDepartmentId(val === ALL_VALUE ? '' : val)}
                  >
                    <SelectTrigger className="h-8 w-48 rounded-[6px] text-xs data-[size=default]:h-8">
                      <SelectValue placeholder="Semua Departemen" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={ALL_VALUE}>Semua Departemen</SelectItem>
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={String(dept.id)}>
                            {dept.code} - {dept.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Status Progres</span>
                  <Select
                    value={actStatus || ALL_VALUE}
                    onValueChange={(val) => setActStatus(val === ALL_VALUE ? '' : val)}
                  >
                    <SelectTrigger className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8">
                      <SelectValue placeholder="Semua Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                        <SelectItem value="planned">Direncanakan</SelectItem>
                        <SelectItem value="in_progress">Ditangani</SelectItem>
                        <SelectItem value="completed">Selesai</SelectItem>
                        <SelectItem value="cancelled">Dibatalkan</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Pegawai PIC</span>
                  <Select
                    value={actPicId || ALL_VALUE}
                    onValueChange={(val) => setActPicId(val === ALL_VALUE ? '' : val)}
                  >
                    <SelectTrigger className="h-8 w-52 rounded-[6px] text-xs data-[size=default]:h-8">
                      <SelectValue placeholder="Semua PIC" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={ALL_VALUE}>Semua PIC</SelectItem>
                        {employees.map((emp) => (
                          <SelectItem key={emp.id} value={String(emp.id)}>
                            {emp.employee_code} - {emp.full_name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                {hasActFilters && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={resetActFilters}
                    className="h-8"
                  >
                    <RotateCcw className="size-4" />
                    Reset
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {actionsViewSwitcher}
              </div>
            </section>

            {actError && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-danger-border bg-danger-subtle px-4 py-3 text-sm text-danger">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{actError}</span>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={loadActions}>
                  <RotateCcw className="size-3.5" />
                  Coba Lagi
                </Button>
              </div>
            )}

            {actionsViewMode === 'list' ? (
              <DataTable
                title="Daftar Rencana Tindak Lanjut Perbaikan"
                countLabel="tindak lanjut"
                columns={actColumns}
                data={actions}
                loading={actLoading}
                error={actError}
                onRetry={loadActions}
                onRowClick={(item) => handleOpenDetail(item)}
                searchable
                searchPlaceholder="Cari judul, rencana, departemen, atau nama PIC..."
                searchValue={actSearch}
                onSearchChange={setActSearch}
                actionsSlot={actionsViewSwitcher}
                emptyTitle="Belum ada rencana tindak lanjut"
                emptyDescription="Adopsi rekomendasi dari tab Rekomendasi Otomatis atau buat rencana tindak lanjut manual dengan menetapkan PIC dan tenggat waktu."
                emptyAction={
                  <Button type="button" size="sm" onClick={openManualCreateModal}>
                    <Plus className="size-4" />
                    Tambah Rencana Manual
                  </Button>
                }
              />
            ) : (
              <KanbanBoard
                columns={ACTION_KANBAN_COLUMNS}
                items={actions}
                loading={actLoading}
                error={actError}
                onRetry={loadActions}
                canMove
                movingItemId={movingActionId}
                onMoveStatus={handleMoveActionStatus}
                onCardClick={handleOpenDetail}
                emptyTitle="Belum ada rencana tindak lanjut"
                emptyDescription="Adopsi rekomendasi dari tab Rekomendasi Otomatis atau buat rencana tindak lanjut manual untuk memantau status pada papan."
                emptyAction={
                  <Button type="button" size="sm" onClick={openManualCreateModal}>
                    <Plus className="size-4" />
                    Tambah Rencana Manual
                  </Button>
                }
                getCardProps={(item) => ({
                  keyPrefix: 'ACT',
                  keyId: item.id,
                  keyIcon: ListChecks,
                  keyTone: 'info',
                  title: item.title,
                  subtitle: item.action_plan,
                  badges: [
                    {
                      key: `src-${item.id}`,
                      tone: item.recommendation_id ? 'discovery' : 'neutral',
                      label: item.recommendation_id ? 'Rekomendasi' : 'Manual',
                    },
                    ...(item.department?.code
                      ? [
                          <IssueKeyChip
                            key={`dept-${item.id}`}
                            code={item.department.code}
                            size="sm"
                          />,
                        ]
                      : []),
                    ...(item.is_overdue
                      ? [
                          {
                            key: `due-${item.id}`,
                            tone: 'danger',
                            label: 'Terlambat',
                            appearance: 'bold',
                          },
                        ]
                      : []),
                  ],
                  meta: (
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <History className="size-3" />
                      <span>{item.updates_count ?? 0} catatan audit</span>
                    </span>
                  ),
                  dueLabel: formatDate(item.due_date),
                  isOverdue: Boolean(item.is_overdue),
                  assigneeName: item.pic_employee?.full_name,
                  assigneeCode: item.pic_employee?.employee_code,
                })}
              />
            )}
          </div>
        )}

        {/* Governance & NFR-08 Audit Footer */}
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

      {/* Create / Adopt Improvement Action FormSheet */}
      <FormSheet
        open={createOpen}
        onOpenChange={(open) => setCreateOpen(open)}
        title={adoptingRec ? 'Adopsi Rekomendasi menjadi Tindak Lanjut' : 'Rencana Tindak Lanjut Baru'}
        description="Tetapkan departemen, penanggung jawab (PIC), rincian langkah, dan tenggat waktu penyelesaian."
      >
        <form onSubmit={handleCreateSubmit} className="flex flex-col gap-4 pb-6">
          {adoptingRec && (
            <div className="rounded-[6px] border border-info-border bg-info-subtle p-3.5 text-xs">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Info className="size-4 text-info" />
                <span>Mengadopsi Rekomendasi Sistem</span>
              </div>
              <p className="mt-1 font-medium text-foreground">{adoptingRec.title}</p>
              <p className="mt-0.5 text-muted-foreground">
                Pemicu: {adoptingRec.trigger_label} ({adoptingRec.target?.name})
              </p>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="create-dept">Departemen Penanggung Jawab</Label>
            <Select
              value={createForm.department_id}
              onValueChange={(val) =>
                setCreateForm((prev) => ({ ...prev, department_id: val }))
              }
            >
              <SelectTrigger id="create-dept" className="h-9 w-full rounded-[6px] data-[size=default]:h-9">
                <SelectValue placeholder="Pilih departemen" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={String(dept.id)}>
                      {dept.code} - {dept.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="create-pic">Pegawai PIC</Label>
            <Select
              value={createForm.pic_employee_id}
              onValueChange={(val) =>
                setCreateForm((prev) => ({ ...prev, pic_employee_id: val }))
              }
            >
              <SelectTrigger id="create-pic" className="h-9 w-full rounded-[6px] data-[size=default]:h-9">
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
            <Label htmlFor="create-title">Judul Rencana Tindakan</Label>
            <Input
              id="create-title"
              value={createForm.title}
              onChange={(e) => setCreateForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Contoh: Redistribusi beban tugas sprint Q4"
              maxLength={255}
              required
              className="h-9 rounded-[6px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="create-plan">Rencana Tindakan Konkret</Label>
            <Textarea
              id="create-plan"
              value={createForm.action_plan}
              onChange={(e) =>
                setCreateForm((prev) => ({ ...prev, action_plan: e.target.value }))
              }
              rows={4}
              placeholder="Uraikan langkah perbaikan, penyesuaian kapasitas, atau jadwal pelatihan..."
              required
              className="rounded-[6px]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="create-due-date">Tenggat Waktu</Label>
              <DatePicker
                id="create-due-date"
                value={createForm.due_date}
                onChange={(val) => setCreateForm((prev) => ({ ...prev, due_date: val }))}
                className="h-9 rounded-[6px]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="create-status">Status Awal</Label>
              <Select
                value={createForm.status}
                onValueChange={(val) => setCreateForm((prev) => ({ ...prev, status: val }))}
              >
                <SelectTrigger id="create-status" className="h-9 w-full rounded-[6px] data-[size=default]:h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="planned">Direncanakan</SelectItem>
                    <SelectItem value="in_progress">Ditangani</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="create-notes">Catatan Audit Awal (Opsional)</Label>
            <Textarea
              id="create-notes"
              value={createForm.notes}
              onChange={(e) => setCreateForm((prev) => ({ ...prev, notes: e.target.value }))}
              rows={2}
              placeholder="Catatan awal untuk log audit NFR-08..."
              className="rounded-[6px]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
              disabled={createSubmitting}
            >
              Batal
            </Button>
            <Button type="submit" disabled={createSubmitting}>
              {createSubmitting && <Spinner className="size-4" />}
              {adoptingRec ? 'Adopsi & Simpan' : 'Simpan Rencana'}
            </Button>
          </div>
        </form>
      </FormSheet>

      {/* 2-Column Jira Update Progress & Audit History FormSheet */}
      <FormSheet
        open={detailOpen && Boolean(selectedAction)}
        onOpenChange={(open) => setDetailOpen(open)}
        title={selectedAction?.title || 'Progres & Jejak Audit'}
        description={
          selectedAction
            ? `${selectedAction.department?.name || '-'} · PIC ${selectedAction.pic_employee?.full_name || '-'}`
            : ''
        }
        headerBadge={
          selectedAction && (
            <>
              <IssueKeyChip
                prefix="ACT"
                id={selectedAction.id}
                icon={ListChecks}
                tone="info"
              />
              <StatusBadge status={selectedAction.status} />
              {selectedAction.is_overdue && (
                <StatusBadge tone="danger" label="Melewati Tenggat" appearance="bold" />
              )}
            </>
          )
        }
        metaTitle="Detail Tindak Lanjut"
        metaPanel={
          selectedAction && (
            <div className="flex flex-col gap-4 text-xs">
              <dl className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Departemen</dt>
                  <dd className="flex items-center gap-1.5 text-right font-medium text-foreground">
                    {selectedAction.department?.code && (
                      <IssueKeyChip code={selectedAction.department.code} size="sm" />
                    )}
                    <span>{selectedAction.department?.name || '-'}</span>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">PIC Penanggung Jawab</dt>
                  <dd className="flex flex-col items-end gap-0.5 text-right font-medium text-foreground">
                    <span>{selectedAction.pic_employee?.full_name || '-'}</span>
                    {selectedAction.pic_employee?.employee_code && (
                      <IssueKeyChip code={selectedAction.pic_employee.employee_code} size="sm" />
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Tenggat Waktu</dt>
                  <dd className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                    <Clock className="size-3.5 text-muted-foreground" />
                    {formatDate(selectedAction.due_date)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Sumber</dt>
                  <dd>
                    <StatusBadge
                      tone={selectedAction.recommendation_id ? 'discovery' : 'neutral'}
                      label={selectedAction.recommendation_id ? 'Rekomendasi' : 'Manual'}
                    />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Catatan Audit</dt>
                  <dd className="font-mono font-semibold text-foreground tabular-nums">
                    {selectedAction.updates?.length ?? selectedAction.updates_count ?? 0} entri
                  </dd>
                </div>
              </dl>

              <Separator />

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full text-danger hover:bg-danger-subtle hover:text-danger"
                onClick={() => setDeleteTarget(selectedAction)}
              >
                <Trash2 className="size-3.5" />
                Hapus Rencana Ini
              </Button>
            </div>
          )
        }
      >
        {selectedAction && (
          <div className="flex flex-col gap-5 pb-4">
            <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4 text-xs">
              <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Rencana Tindakan Konkret
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                {selectedAction.action_plan}
              </p>
              {selectedAction.recommendation && (
                <p className="mt-2 text-muted-foreground">
                  Sumber Rekomendasi: {selectedAction.recommendation.title}
                </p>
              )}
            </div>

            <form onSubmit={handleUpdateSubmit} className="space-y-4">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Perbarui Progres Tindak Lanjut
              </h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="upd-status">Status Terbaru</Label>
                  <Select
                    value={updateForm.status}
                    onValueChange={(val) => setUpdateForm((prev) => ({ ...prev, status: val }))}
                  >
                    <SelectTrigger id="upd-status" className="h-9 w-full rounded-[6px] data-[size=default]:h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="planned">Direncanakan</SelectItem>
                        <SelectItem value="in_progress">Ditangani</SelectItem>
                        <SelectItem value="completed">Selesai</SelectItem>
                        <SelectItem value="cancelled">Dibatalkan</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="upd-due-date">Tenggat Waktu</Label>
                  <DatePicker
                    id="upd-due-date"
                    value={updateForm.due_date}
                    onChange={(val) => setUpdateForm((prev) => ({ ...prev, due_date: val }))}
                    className="h-9 rounded-[6px]"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="upd-pic">PIC Penanggung Jawab</Label>
                <Select
                  value={updateForm.pic_employee_id}
                  onValueChange={(val) =>
                    setUpdateForm((prev) => ({ ...prev, pic_employee_id: val }))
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
                  onChange={(e) => setUpdateForm((prev) => ({ ...prev, notes: e.target.value }))}
                  rows={2}
                  placeholder="Tuliskan hasil progres, kendala, atau verifikasi penyelesaian..."
                  className="rounded-[6px]"
                />
              </div>

              <Button type="submit" variant="default" className="w-full" disabled={detailSubmitting}>
                {detailSubmitting && <Spinner className="size-4" />}
                Simpan Pembaruan
              </Button>
            </form>

            <Separator />

            {/* Chronological Audit Timeline */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                  Jejak Audit Perubahan (NFR-08)
                </h3>
                <Badge variant="outline" className="tabular-nums">
                  {selectedAction.updates?.length ?? 0} entri
                </Badge>
              </div>

              {detailLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((n) => (
                    <Skeleton key={n} className="h-14 w-full rounded-[6px]" />
                  ))}
                </div>
              ) : !selectedAction.updates || selectedAction.updates.length === 0 ? (
                <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3 text-xs text-muted-foreground">
                  Belum ada catatan riwayat perubahan pada tindakan ini.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selectedAction.updates.map((log) => (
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

      {/* Delete ConfirmDialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Hapus Rencana Tindak Lanjut"
        description={
          deleteTarget
            ? `Hapus rencana "${deleteTarget.title}" beserta seluruh riwayat auditnya? Jika rencana ini hasil adopsi dan tidak ada rencana lain pada rekomendasi terkait, status rekomendasi akan dikembalikan menjadi belum diadopsi.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
}
