import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Edit3,
  Plus,
  RotateCcw,
  Target,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { formatDate, toApiDate, toISODateLocal } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { extractApiError } from '@/services/api';
import { competencyService } from '@/services/competencyService';
import { departmentService } from '@/services/departmentService';
import { employeeService } from '@/services/employeeService';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  ConfirmDialog,
  DataTable,
  DatePicker,
  FormSheet,
  IssueKeyChip,
  KpiStatCard,
  RowActionsMenu,
  StatusBadge,
} from '@/components/workbalance';

const ALL_VALUE = '__all__';

const LEVEL_OPTIONS = [
  { value: '1', label: '1 - Dasar' },
  { value: '2', label: '2 - Berkembang' },
  { value: '3', label: '3 - Kompeten' },
  { value: '4', label: '4 - Mahir' },
  { value: '5', label: '5 - Ahli' },
];

const SUGGESTED_CATEGORIES = [
  'Teknis',
  'Kepemimpinan',
  'Operasional',
  'Kepatuhan',
  'Analitik',
  'Komunikasi',
];

function computeGapMetrics(currentLevel, targetLevel) {
  const current = Number(currentLevel) || 0;
  const target = Number(targetLevel) || 0;
  const gap = Math.max(0, target - current);
  const attainmentRate =
    target > 0 ? Math.min(100, Math.round((current / target) * 1000) / 10) : 100;
  const gapStatus = gap === 0 ? 'met' : gap === 1 ? 'gap' : 'critical_gap';
  return { current, target, gap, attainmentRate, gapStatus, needsTraining: gap > 0 };
}

function getProgressBarClass(gapStatus) {
  if (gapStatus === 'met') return 'bg-success-solid';
  if (gapStatus === 'gap') return 'bg-warning-solid';
  return 'bg-danger-solid';
}

function emptyAssessmentForm(competencies = [], employees = [], isEmployeeMode = false) {
  return {
    employee_id: !isEmployeeMode && employees[0]?.id ? String(employees[0].id) : '',
    competency_id: competencies[0]?.id ? String(competencies[0].id) : '',
    current_level: '3',
    target_level: '4',
    last_assessed_at: toISODateLocal(),
  };
}

function emptyCatalogForm() {
  return {
    name: '',
    category: 'Teknis',
    description: '',
  };
}

function EmployeeIdentity({ employee }) {
  const emp = employee || {};

  return (
    <div className="flex items-center gap-2.5">
      <Avatar className="size-8 border border-border">
        <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
          {getInitials(emp.full_name)}
        </AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-sm font-medium text-foreground">
          {emp.full_name || '-'}
        </span>
        {emp.employee_code ? (
          <IssueKeyChip code={emp.employee_code} size="sm" />
        ) : (
          <span className="truncate font-mono text-xs text-muted-foreground">-</span>
        )}
      </div>
    </div>
  );
}

export default function CompetenciesPage({ readOnly = false }) {
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const isEmployeeMode = readOnly || user?.role === 'employee';

  const [activeTab, setActiveTab] = useState('assessments');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Assessments data
  const [assessments, setAssessments] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    met_count: 0,
    gap_count: 0,
    critical_gap_count: 0,
    below_target_count: 0,
    target_achievement_rate: 0,
    average_current_level: 0,
    average_target_level: 0,
    average_gap: 0,
    assessed_employees_count: 0,
  });

  // Catalog & lookup data
  const [competencies, setCompetencies] = useState([]);
  const [allCompetencies, setAllCompetencies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);

  // Filters for Assessments
  const [search, setSearch] = useState('');
  const [gapStatusFilter, setGapStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [competencyFilter, setCompetencyFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  // Filters for Catalog (Admin/Manager)
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState('');

  // Detail Sheet State (Assessment)
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState(null);

  // Create / Edit Assessment Sheet
  const [assessmentSheetOpen, setAssessmentSheetOpen] = useState(false);
  const [editingAssessment, setEditingAssessment] = useState(null);
  const [assessmentForm, setAssessmentForm] = useState(() =>
    emptyAssessmentForm([], [], isEmployeeMode)
  );
  const [assessmentFormError, setAssessmentFormError] = useState('');
  const [assessmentSubmitting, setAssessmentSubmitting] = useState(false);

  // Delete Assessment Dialog
  const [deletingAssessment, setDeletingAssessment] = useState(null);
  const [deleteAssessmentLoading, setDeleteAssessmentLoading] = useState(false);

  // Create / Edit Catalog Sheet (Admin/Manager)
  const [catalogSheetOpen, setCatalogSheetOpen] = useState(false);
  const [editingCatalog, setEditingCatalog] = useState(null);
  const [catalogForm, setCatalogForm] = useState(emptyCatalogForm);
  const [catalogFormError, setCatalogFormError] = useState('');
  const [catalogSubmitting, setCatalogSubmitting] = useState(false);

  // Delete Catalog Dialog
  const [deletingCatalog, setDeletingCatalog] = useState(null);
  const [deleteCatalogLoading, setDeleteCatalogLoading] = useState(false);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');

    const hasCatalogFilters = Boolean(catalogSearch.trim() || catalogCategoryFilter);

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
        !isEmployeeMode && hasCatalogFilters
          ? competencyService.getCompetencies()
          : Promise.resolve(null),
        !isEmployeeMode
          ? employeeService.getEmployees({ status: 'active' })
          : Promise.resolve(null),
        !isEmployeeMode ? departmentService.getDepartments() : Promise.resolve(null),
      ]);

      setAssessments(assessmentRes?.employee_competencies || []);
      setSummary(
        assessmentRes?.summary || {
          total: 0,
          met_count: 0,
          gap_count: 0,
          critical_gap_count: 0,
          below_target_count: 0,
          target_achievement_rate: 0,
          average_current_level: 0,
          average_target_level: 0,
          average_gap: 0,
          assessed_employees_count: 0,
        }
      );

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
      setErrorMsg(
        extractApiError(err, 'Gagal memuat data kompetensi dan kesenjangan pegawai.').message
      );
    } finally {
      setLoading(false);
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

  useRefetchOnFocus(loadAllData);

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

  const resetAssessmentFilters = () => {
    setSearch('');
    setGapStatusFilter('');
    setCategoryFilter('');
    setCompetencyFilter('');
    setDepartmentFilter('');
  };

  const hasCatalogFilters = useMemo(
    () => Boolean(catalogSearch.trim() || catalogCategoryFilter),
    [catalogSearch, catalogCategoryFilter]
  );

  const resetCatalogFilters = () => {
    setCatalogSearch('');
    setCatalogCategoryFilter('');
  };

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

  // Detail Handler
  const openDetailSheet = useCallback(async (item) => {
    setSelectedAssessment(item);
    setDetailSheetOpen(true);
    setDetailLoading(true);

    try {
      const detail = await competencyService.getEmployeeCompetency(item.id);
      if (detail) {
        setSelectedAssessment(detail);
      }
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal memuat detail kompetensi pegawai.').message);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // Create / Edit Assessment Handlers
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
      await loadAllData();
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
      await loadAllData();
    } catch (err) {
      toast.error(
        extractApiError(err, 'Catatan kompetensi pegawai tidak dapat dihapus.').message
      );
      setDeletingAssessment(null);
    } finally {
      setDeleteAssessmentLoading(false);
    }
  };

  // Catalog Create / Edit / Delete Handlers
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
      await loadAllData();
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
      await loadAllData();
    } catch (err) {
      toast.error(extractApiError(err, 'Kompetensi tidak dapat dihapus.').message);
      setDeletingCatalog(null);
    } finally {
      setDeleteCatalogLoading(false);
    }
  };

  const assessmentColumns = useMemo(() => {
    const cols = [];

    if (!isEmployeeMode) {
      cols.push(
        {
          accessorFn: (row) => row.employee?.full_name || '-',
          id: 'employee',
          header: 'Pegawai',
          size: 215,
          minSize: 150,
          maxSize: 360,
          cell: ({ row }) => {
            const emp = row.original.employee || {};
            const name = emp.full_name || '-';
            const code = emp.employee_code || '';
            const tooltip = code ? `${name} (${code})` : name;
            return (
              <div className="flex min-w-0 items-center gap-2.5" title={tooltip}>
                <Avatar className="size-7 shrink-0 border border-border">
                  <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                    {getInitials(name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-col items-start gap-0.5">
                  <span className="max-w-full truncate text-xs font-medium text-foreground">
                    {name}
                  </span>
                  {code && <IssueKeyChip code={code} size="sm" />}
                </div>
              </div>
            );
          },
        },
        {
          accessorFn: (row) => row.employee?.department?.name || '-',
          id: 'department',
          header: 'Departemen',
          size: 180,
          minSize: 120,
          maxSize: 300,
          cell: ({ row }) => {
            const dept = row.original.employee?.department;
            if (!dept) {
              return <span className="text-xs text-muted-foreground">-</span>;
            }
            const label = dept.code ? `${dept.code} · ${dept.name}` : dept.name || '-';
            return (
              <div className="flex min-w-0 items-center gap-1.5" title={label}>
                {dept.code && <IssueKeyChip code={dept.code} size="sm" />}
                <span className="min-w-0 truncate text-xs text-foreground">
                  {dept.name || '-'}
                </span>
              </div>
            );
          },
        }
      );
    }

    cols.push(
      {
        accessorFn: (row) => row.competency?.name || '-',
        id: 'competency',
        header: 'Kompetensi',
        size: 275,
        minSize: 175,
        maxSize: 440,
        cell: ({ row }) => {
          const name = row.original.competency?.name || '-';
          const compId = row.original.competency?.id || row.original.id;
          return (
            <div className="flex min-w-0 items-center gap-2" title={name}>
              <IssueKeyChip prefix="CMP" id={compId} size="sm" />
              <span className="min-w-0 truncate text-xs font-medium text-foreground">
                {name}
              </span>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => row.competency?.category || '-',
        id: 'category',
        header: 'Kategori',
        size: 145,
        minSize: 105,
        maxSize: 240,
        cell: ({ row }) => {
          const cat = row.original.competency?.category || '-';
          return (
            <Badge variant="secondary" className="max-w-full truncate text-xs font-normal" title={cat}>
              {cat}
            </Badge>
          );
        },
      },
      {
        accessorKey: 'current_level',
        id: 'current_level',
        header: 'Level Saat Ini',
        size: 145,
        minSize: 115,
        maxSize: 220,
        cell: ({ row }) => {
          const metrics = computeGapMetrics(
            row.original.current_level,
            row.original.target_level
          );
          const widthPct = row.original.attainment_rate ?? metrics.attainmentRate;
          const statusKey = row.original.gap_status || metrics.gapStatus;

          return (
            <div className="flex items-center gap-2">
              <span className="w-9 shrink-0 text-xs font-semibold text-foreground tabular-nums">
                {metrics.current} / {metrics.target}
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${getProgressBarClass(statusKey)}`}
                  style={{ width: `${Math.max(8, Math.min(100, Number(widthPct)))}%` }}
                />
              </div>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => Number(row.gap ?? Math.max(0, (row.target_level || 0) - (row.current_level || 0))),
        id: 'gap',
        header: 'Kesenjangan',
        size: 120,
        minSize: 96,
        maxSize: 180,
        cell: ({ row }) => {
          const gapVal =
            row.original.gap ??
            Math.max(0, (row.original.target_level || 0) - (row.original.current_level || 0));
          const text = gapVal === 0 ? '0 (Tercapai)' : `-${gapVal} level`;
          return (
            <span
              className={`block truncate text-xs font-medium tabular-nums ${
                gapVal === 0 ? 'text-success' : gapVal >= 2 ? 'text-danger' : 'text-warning'
              }`}
              title={text}
            >
              {text}
            </span>
          );
        },
      },
      {
        accessorFn: (row) =>
          row.gap_status || computeGapMetrics(row.current_level, row.target_level).gapStatus,
        id: 'gap_status',
        header: 'Status',
        size: 165,
        minSize: 130,
        maxSize: 240,
        cell: ({ row }) => {
          const statusKey =
            row.original.gap_status ||
            computeGapMetrics(row.original.current_level, row.original.target_level).gapStatus;
          return (
            <div className="whitespace-nowrap">
              <StatusBadge status={statusKey} />
            </div>
          );
        },
      },
      {
        accessorFn: (row) => toApiDate(row.last_assessed_at) || '',
        id: 'last_assessed_at',
        header: 'Terakhir Dinilai',
        size: 155,
        minSize: 125,
        maxSize: 220,
        cell: ({ row }) => {
          const formatted = formatDate(row.original.last_assessed_at);
          return (
            <span
              className="block truncate text-xs text-muted-foreground tabular-nums"
              title={formatted}
            >
              {formatted}
            </span>
          );
        },
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Aksi</span>,
        enableSorting: false,
        enableResizing: false,
        size: 64,
        minSize: 56,
        maxSize: 72,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <RowActionsMenu
              ariaLabel="Aksi penilaian kompetensi"
              items={[
                {
                  key: 'edit',
                  label: 'Ubah Penilaian',
                  icon: Edit3,
                  onSelect: () => openEditAssessmentSheet(item),
                },
                {
                  key: 'delete',
                  label: 'Hapus',
                  icon: Trash2,
                  variant: 'destructive',
                  onSelect: () => setDeletingAssessment(item),
                },
              ]}
            />
          );
        },
      }
    );

    return cols;
  }, [isEmployeeMode, openEditAssessmentSheet]);

  const catalogColumns = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: 'Nama Kompetensi',
        size: 285,
        minSize: 180,
        maxSize: 440,
        cell: ({ row }) => {
          const name = row.original.name || '-';
          return (
            <div className="flex min-w-0 items-center gap-2" title={name}>
              <IssueKeyChip prefix="CMP" id={row.original.id} size="sm" />
              <span className="min-w-0 truncate text-xs font-medium text-foreground">
                {name}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: 'category',
        header: 'Kategori',
        size: 155,
        minSize: 110,
        maxSize: 240,
        cell: ({ row }) => (
          <Badge variant="secondary" className="text-xs font-normal">
            {row.original.category || '-'}
          </Badge>
        ),
      },
      {
        accessorKey: 'description',
        header: 'Deskripsi',
        size: 320,
        minSize: 180,
        maxSize: 560,
        cell: ({ row }) => {
          const desc = row.original.description || '-';
          return (
            <span className="block truncate text-xs text-muted-foreground" title={desc}>
              {desc}
            </span>
          );
        },
      },
      {
        accessorFn: (row) => Number(row.employee_competencies_count ?? 0),
        id: 'employee_competencies_count',
        header: 'Penilaian Terkait',
        size: 145,
        minSize: 115,
        maxSize: 200,
        cell: ({ row }) => {
          const count = Number(row.original.employee_competencies_count ?? 0);
          return (
            <span className="block truncate text-xs font-medium text-foreground tabular-nums">
              {count} catatan
            </span>
          );
        },
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Aksi</span>,
        enableSorting: false,
        enableResizing: false,
        size: 64,
        minSize: 56,
        maxSize: 72,
        cell: ({ row }) => {
          const item = row.original;
          const inUse = Number(item.employee_competencies_count ?? 0) > 0;
          return (
            <RowActionsMenu
              ariaLabel="Aksi katalog kompetensi"
              items={[
                {
                  key: 'edit',
                  label: 'Ubah',
                  icon: Edit3,
                  onSelect: () => openEditCatalogSheet(item),
                },
                {
                  key: 'delete',
                  label: 'Hapus',
                  icon: Trash2,
                  variant: 'destructive',
                  title: inUse
                    ? 'Masih digunakan oleh penilaian pegawai'
                    : 'Hapus kompetensi',
                  onSelect: () => setDeletingCatalog(item),
                },
              ]}
            />
          );
        },
      },
    ],
    [openEditCatalogSheet]
  );

  const previewMetrics = useMemo(
    () => computeGapMetrics(assessmentForm.current_level, assessmentForm.target_level),
    [assessmentForm.current_level, assessmentForm.target_level]
  );

  const achievementRate = Number(summary.target_achievement_rate || 0);
  const criticalCount = Number(summary.critical_gap_count || 0);

  const assessmentsPanel = (
    <DataTable
      title={isEmployeeMode ? 'Daftar Kompetensi Saya' : 'Penilaian & Kesenjangan Pegawai'}
      countLabel="catatan"
      columns={assessmentColumns}
      data={assessments}
      loading={loading}
      error={errorMsg}
      onRetry={loadAllData}
      searchable
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={
        isEmployeeMode
          ? 'Cari kompetensi atau kategori...'
          : 'Cari pegawai, kode, departemen, atau kompetensi...'
      }
      pageSize={10}
      onRowClick={(row) => openDetailSheet(row)}
      emptyTitle={
        hasAssessmentFilters
          ? 'Tidak ada catatan sesuai filter'
          : 'Belum ada catatan kompetensi'
      }
      emptyDescription={
        hasAssessmentFilters
          ? 'Ubah kata kunci pencarian atau setel ulang filter untuk melihat penilaian kompetensi.'
          : isEmployeeMode
            ? 'Catat tingkat keterampilan Anda saat ini beserta level target pengembangan.'
            : 'Mulai catat level kompetensi pegawai untuk memetakan kesenjangan dan kebutuhan pelatihan tim.'
      }
      emptyAction={
        <div className="flex flex-wrap items-center justify-center gap-2">
          {hasAssessmentFilters && (
            <Button variant="outline" size="sm" onClick={resetAssessmentFilters}>
              <RotateCcw className="size-4" data-icon="inline-start" />
              Reset Filter
            </Button>
          )}
          <Button variant="default" size="sm" onClick={openCreateAssessmentSheet}>
            <Plus className="size-4" data-icon="inline-start" />
            Catat Kompetensi
          </Button>
        </div>
      }
      filterSlot={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            name="filter_gap_status"
            value={gapStatusFilter || ALL_VALUE}
            onValueChange={(val) => setGapStatusFilter(val === ALL_VALUE ? '' : val)}
          >
            <SelectTrigger
              id="comp-filter-gap"
              size="sm"
              aria-label="Filter Status Kesenjangan"
              className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
            >
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                <SelectItem value="critical_gap">Prioritas Pelatihan</SelectItem>
                <SelectItem value="gap">Perlu Pengembangan</SelectItem>
                <SelectItem value="met">Mencapai Target</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            name="filter_category"
            value={categoryFilter || ALL_VALUE}
            onValueChange={(val) => setCategoryFilter(val === ALL_VALUE ? '' : val)}
          >
            <SelectTrigger
              id="comp-filter-category"
              size="sm"
              aria-label="Filter Kategori Kompetensi"
              className="h-8 w-40 rounded-[6px] text-xs data-[size=default]:h-8"
            >
              <SelectValue placeholder="Semua Kategori" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Kategori</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            name="filter_competency_id"
            value={competencyFilter || ALL_VALUE}
            onValueChange={(val) => setCompetencyFilter(val === ALL_VALUE ? '' : val)}
          >
            <SelectTrigger
              id="comp-filter-competency"
              size="sm"
              aria-label="Filter Kompetensi"
              className="h-8 w-48 rounded-[6px] text-xs data-[size=default]:h-8"
            >
              <SelectValue placeholder="Semua Kompetensi" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Kompetensi</SelectItem>
                {allCompetencies.map((comp) => (
                  <SelectItem key={comp.id} value={String(comp.id)}>
                    {comp.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          {!isEmployeeMode && (
            <Select
              name="filter_department_id"
              value={departmentFilter || ALL_VALUE}
              onValueChange={(val) => setDepartmentFilter(val === ALL_VALUE ? '' : val)}
            >
              <SelectTrigger
                id="comp-filter-department"
                size="sm"
                aria-label="Filter Departemen"
                className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
              >
                <SelectValue placeholder="Semua Departemen" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_VALUE}>Semua Departemen</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={String(dept.id)}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}

          <AnimatePresence initial={false}>
            {hasAssessmentFilters && (
              <motion.div
                key="comp-reset-filters"
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              >
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 rounded-[6px] text-xs"
                  onClick={resetAssessmentFilters}
                >
                  <RotateCcw className="size-4" data-icon="inline-start" />
                  Reset
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      }
      actionsSlot={
        <Button
          variant="default"
          size="sm"
          className="h-8 rounded-[6px] text-xs"
          onClick={openCreateAssessmentSheet}
        >
          <Plus className="size-4" data-icon="inline-start" />
          Catat Kompetensi
        </Button>
      }
    />
  );

  return (
    <AppShell
      title={isEmployeeMode ? 'Kompetensi Saya' : 'Kompetensi & Kesenjangan'}
      breadcrumb="Kesejahteraan"
    >
      <div className="flex flex-col gap-6">
        {/* Row 1: 4 KPI Cards */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-32 rounded-[8px]" />
            ))}
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiStatCard
              label="Total Penilaian"
              value={summary.total ?? 0}
              unit="catatan"
              hint={
                isEmployeeMode
                  ? 'Kompetensi pribadi tercatat'
                  : `${summary.assessed_employees_count ?? 0} pegawai ternilai`
              }
            />

            <KpiStatCard
              label="Capaian Target"
              value={`${achievementRate.toFixed(1)}%`}
              statusTone={achievementRate >= 75 ? 'success' : 'warning'}
              statusLabel={`${summary.met_count ?? 0} mencapai target`}
            />

            <KpiStatCard
              label="Perlu Pengembangan"
              value={summary.below_target_count ?? 0}
              unit="kompetensi"
              statusTone={criticalCount > 0 ? 'danger' : 'warning'}
              statusLabel={`${criticalCount} prioritas pelatihan`}
            />

            <KpiStatCard
              label="Rata-Rata Level"
              value={`${Number(summary.average_current_level || 0).toFixed(1)} / ${Number(
                summary.average_target_level || 0
              ).toFixed(1)}`}
              hint={`Rata-rata gap ${Number(summary.average_gap || 0).toFixed(1)} level`}
            />
          </section>
        )}

        {/* Row 2: Tabbed Assessment & Catalog View (Admin/Manager) or Direct Assessment View (Employee) */}
        {isEmployeeMode ? (
          assessmentsPanel
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="gap-5">
            <TabsList>
              <TabsTrigger value="assessments" className="gap-1.5">
                <Target className="size-4" />
                <span>Penilaian Pegawai</span>
              </TabsTrigger>
              <TabsTrigger value="catalog" className="gap-1.5">
                <BookOpen className="size-4" />
                <span>Katalog Kompetensi</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="assessments">{assessmentsPanel}</TabsContent>

            <TabsContent value="catalog">
              <DataTable
                title="Katalog Master Kompetensi"
                countLabel="kompetensi"
                columns={catalogColumns}
                data={competencies}
                loading={loading}
                error={errorMsg}
                onRetry={loadAllData}
                searchable
                searchValue={catalogSearch}
                onSearchChange={setCatalogSearch}
                searchPlaceholder="Cari nama, kategori, atau deskripsi kompetensi..."
                pageSize={10}
                emptyTitle={
                  hasCatalogFilters
                    ? 'Tidak ada kompetensi sesuai filter'
                    : 'Belum ada katalog kompetensi'
                }
                emptyDescription={
                  hasCatalogFilters
                    ? 'Ubah kata kunci pencarian atau pilih kategori lain.'
                    : 'Tambahkan daftar kompetensi standar organisasi sebagai acuan penilaian.'
                }
                emptyAction={
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {hasCatalogFilters && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={resetCatalogFilters}
                      >
                        <RotateCcw className="size-4" data-icon="inline-start" />
                        Reset Filter
                      </Button>
                    )}
                    <Button
                      variant="default"
                      size="sm"
                      onClick={openCreateCatalogSheet}
                    >
                      <Plus className="size-4" data-icon="inline-start" />
                      Tambah Kompetensi
                    </Button>
                  </div>
                }
                filterSlot={
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      name="catalog_filter_category"
                      value={catalogCategoryFilter || ALL_VALUE}
                      onValueChange={(val) =>
                        setCatalogCategoryFilter(val === ALL_VALUE ? '' : val)
                      }
                    >
                      <SelectTrigger
                        id="catalog-filter-category"
                        size="sm"
                        aria-label="Filter Kategori Katalog"
                        className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
                      >
                        <SelectValue placeholder="Semua Kategori" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value={ALL_VALUE}>Semua Kategori</SelectItem>
                          {categories.map((cat) => (
                            <SelectItem key={cat} value={cat}>
                              {cat}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>

                    {hasCatalogFilters && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 rounded-[6px] text-xs"
                        onClick={resetCatalogFilters}
                      >
                        <RotateCcw className="size-4" data-icon="inline-start" />
                        Reset
                      </Button>
                    )}
                  </div>
                }
                actionsSlot={
                  <Button
                    variant="default"
                    size="sm"
                    className="h-8 rounded-[6px] text-xs"
                    onClick={openCreateCatalogSheet}
                  >
                    <Plus className="size-4" data-icon="inline-start" />
                    Tambah Kompetensi
                  </Button>
                }
              />
            </TabsContent>
          </Tabs>
        )}
      </div>

      {/* Sheet 1: Detail Kompetensi Pegawai */}
      <FormSheet
        open={detailSheetOpen && Boolean(selectedAssessment)}
        onOpenChange={setDetailSheetOpen}
        title="Detail Kesenjangan Kompetensi"
        description={selectedAssessment?.competency?.name || undefined}
        headerBadge={
          selectedAssessment && (
            <>
              <IssueKeyChip
                prefix="CMP"
                id={selectedAssessment.competency?.id || selectedAssessment.id}
              />
              <StatusBadge
                status={
                  selectedAssessment.gap_status ||
                  computeGapMetrics(
                    selectedAssessment.current_level,
                    selectedAssessment.target_level
                  ).gapStatus
                }
              />
            </>
          )
        }
        metaTitle="Detail Penilaian"
        metaPanel={
          selectedAssessment && (
            <div className="flex flex-col gap-4 text-xs">
              {!isEmployeeMode && (
                <>
                  <div>
                    <span className="mb-2 block text-[11px] text-muted-foreground">
                      Pegawai
                    </span>
                    <EmployeeIdentity employee={selectedAssessment.employee} />
                  </div>

                  <Separator />
                </>
              )}

              <dl className="flex flex-col gap-3">
                {!isEmployeeMode && (
                  <div className="flex items-start justify-between gap-3">
                    <dt className="shrink-0 text-muted-foreground">Departemen</dt>
                    <dd className="flex flex-col items-end gap-0.5 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1.5 font-medium text-foreground">
                        {selectedAssessment.employee?.department?.code && (
                          <IssueKeyChip
                            code={selectedAssessment.employee.department.code}
                            size="sm"
                          />
                        )}
                        <span>{selectedAssessment.employee?.department?.name || '-'}</span>
                      </div>
                      {selectedAssessment.employee?.position?.title && (
                        <span className="text-[11px] text-muted-foreground">
                          {selectedAssessment.employee.position.title}
                        </span>
                      )}
                    </dd>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Kategori</dt>
                  <dd>
                    <Badge variant="secondary" className="text-xs font-normal">
                      {selectedAssessment.competency?.category || '-'}
                    </Badge>
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Status</dt>
                  <dd>
                    <StatusBadge
                      status={
                        selectedAssessment.gap_status ||
                        computeGapMetrics(
                          selectedAssessment.current_level,
                          selectedAssessment.target_level
                        ).gapStatus
                      }
                    />
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Terakhir Dinilai</dt>
                  <dd className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                    <Calendar className="size-3.5 text-muted-foreground" />
                    {formatDate(selectedAssessment.last_assessed_at)}
                  </dd>
                </div>
              </dl>
            </div>
          )
        }
        loading={detailLoading}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDetailSheetOpen(false)}
            >
              Tutup
            </Button>
            {selectedAssessment && (
              <Button
                variant="default"
                onClick={() => {
                  const target = selectedAssessment;
                  setDetailSheetOpen(false);
                  openEditAssessmentSheet(target);
                }}
              >
                <Edit3 className="size-4" data-icon="inline-start" />
                Ubah Penilaian
              </Button>
            )}
          </>
        }
      >
        {selectedAssessment && (() => {
          const detailMetrics = computeGapMetrics(
            selectedAssessment.current_level,
            selectedAssessment.target_level
          );
          const detailGapStatus = selectedAssessment.gap_status || detailMetrics.gapStatus;
          const detailGap = selectedAssessment.gap ?? detailMetrics.gap;
          const detailAttainment = Number(
            selectedAssessment.attainment_rate ?? detailMetrics.attainmentRate
          );
          const needsTraining =
            selectedAssessment.needs_training ?? detailMetrics.needsTraining;

          return (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <h4 className="text-base font-bold tracking-[-0.02em] text-foreground">
                  {selectedAssessment.competency?.name || '-'}
                </h4>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {selectedAssessment.competency?.description ||
                    'Belum ada deskripsi kompetensi.'}
                </p>
              </div>

              <div className="flex flex-col gap-3 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    Level Saat Ini vs Target
                  </span>
                  <span className="text-xs font-semibold text-foreground tabular-nums">
                    Level {selectedAssessment.current_level} dari{' '}
                    {selectedAssessment.target_level}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${getProgressBarClass(
                      detailGapStatus
                    )}`}
                    style={{ width: `${Math.max(8, Math.min(100, detailAttainment))}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                  <span>
                    Kesenjangan:{' '}
                    <strong className="font-semibold text-foreground">
                      {detailGap === 0 ? '0 level (Tercapai)' : `-${detailGap} level`}
                    </strong>
                  </span>
                  <span>
                    Capaian:{' '}
                    <strong className="font-semibold text-foreground">
                      {detailAttainment.toFixed(1)}%
                    </strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
                <p className="text-xs font-semibold text-foreground">
                  Arah Tindak Lanjut Pengembangan
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {needsTraining
                    ? 'Kompetensi berada di bawah level target. Pertimbangkan penjadwalan program pelatihan terkait atau pendampingan teknis secara suportif.'
                    : 'Kompetensi telah memenuhi level target yang ditetapkan. Pertahankan praktik kerja dan pemutakhiran berkala.'}
                </p>
              </div>
            </div>
          );
        })()}
      </FormSheet>

      {/* Sheet 2: Tambah / Ubah Penilaian Kompetensi */}
      <FormSheet
        open={assessmentSheetOpen}
        onOpenChange={setAssessmentSheetOpen}
        title={
          editingAssessment
            ? 'Ubah Penilaian Kompetensi'
            : 'Catat Penilaian Kompetensi'
        }
        description="Catat level kompetensi saat ini (skala 1-5) dan level target pengembangan."
        headerBadge={
          editingAssessment && (
            <>
              <IssueKeyChip
                prefix="CMP"
                id={editingAssessment.competency?.id || editingAssessment.id}
              />
              <StatusBadge
                status={
                  editingAssessment.gap_status ||
                  computeGapMetrics(
                    editingAssessment.current_level,
                    editingAssessment.target_level
                  ).gapStatus
                }
              />
            </>
          )
        }
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAssessmentSheetOpen(false)}
              disabled={assessmentSubmitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="default"
              form="employee-competency-form"
              disabled={assessmentSubmitting}
            >
              {assessmentSubmitting && <Spinner data-icon="inline-start" />}
              {assessmentSubmitting
                ? 'Menyimpan...'
                : editingAssessment
                  ? 'Simpan Perubahan'
                  : 'Simpan Penilaian'}
            </Button>
          </>
        }
      >
        <form
          id="employee-competency-form"
          onSubmit={handleAssessmentSubmit}
          className="flex flex-col gap-5"
        >
          <AnimatePresence initial={false}>
            {assessmentFormError && (
              <motion.div
                key="comp-form-error"
                role="alert"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                className="flex items-start gap-2.5 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{assessmentFormError}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {!isEmployeeMode && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ec-employee-id" className="text-xs font-semibold">
                Pegawai <span className="text-danger">*</span>
              </Label>
              <Select
                name="employee_id"
                value={assessmentForm.employee_id || undefined}
                onValueChange={(val) =>
                  setAssessmentForm((prev) => ({ ...prev, employee_id: val }))
                }
              >
                <SelectTrigger id="ec-employee-id" className="h-9 w-full rounded-[6px]">
                  <SelectValue placeholder="Pilih Pegawai Aktif" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {employeeOptions.map((emp) => (
                      <SelectItem key={emp.id} value={String(emp.id)}>
                        <span className="inline-flex items-center gap-2">
                          <span className="font-mono text-xs font-normal text-muted-foreground">
                            {emp.employee_code || '-'}
                          </span>
                          <span>
                            {emp.full_name}
                            {emp.department?.name ? ` (${emp.department.name})` : ''}
                          </span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ec-competency-id" className="text-xs font-semibold">
              Kompetensi <span className="text-danger">*</span>
            </Label>
            <Select
              name="competency_id"
              value={assessmentForm.competency_id || undefined}
              onValueChange={(val) =>
                setAssessmentForm((prev) => ({ ...prev, competency_id: val }))
              }
            >
              <SelectTrigger id="ec-competency-id" className="h-9 w-full rounded-[6px]">
                <SelectValue placeholder="Pilih Kompetensi" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {catalogOptionsForForm.map((comp) => (
                    <SelectItem key={comp.id} value={String(comp.id)}>
                      {comp.name} ({comp.category})
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ec-current-level" className="text-xs font-semibold">
                Level Saat Ini <span className="text-danger">*</span>
              </Label>
              <Select
                name="current_level"
                value={assessmentForm.current_level}
                onValueChange={(val) =>
                  setAssessmentForm((prev) => ({ ...prev, current_level: val }))
                }
              >
                <SelectTrigger id="ec-current-level" className="h-9 w-full rounded-[6px]">
                  <SelectValue placeholder="Pilih Level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {LEVEL_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ec-target-level" className="text-xs font-semibold">
                Level Target <span className="text-danger">*</span>
              </Label>
              <Select
                name="target_level"
                value={assessmentForm.target_level}
                onValueChange={(val) =>
                  setAssessmentForm((prev) => ({ ...prev, target_level: val }))
                }
              >
                <SelectTrigger id="ec-target-level" className="h-9 w-full rounded-[6px]">
                  <SelectValue placeholder="Pilih Target" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {LEVEL_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ec-assessed-at" className="text-xs font-semibold">
              Tanggal Penilaian
            </Label>
            <DatePicker
              id="ec-assessed-at"
              ariaLabel="Tanggal Penilaian"
              value={assessmentForm.last_assessed_at}
              onChange={(val) =>
                setAssessmentForm((prev) => ({ ...prev, last_assessed_at: val }))
              }
              className="h-9 rounded-[6px]"
            />
          </div>

          {/* Live Gap Preview */}
          <div className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Pratinjau Kesenjangan
              </span>
              <StatusBadge status={previewMetrics.gapStatus} />
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full transition-all duration-200 ${getProgressBarClass(
                  previewMetrics.gapStatus
                )}`}
                style={{ width: `${Math.max(8, previewMetrics.attainmentRate)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
              <span>
                Gap: {previewMetrics.gap === 0 ? '0 level' : `-${previewMetrics.gap} level`}
              </span>
              <span>Capaian: {previewMetrics.attainmentRate.toFixed(1)}%</span>
            </div>
          </div>
        </form>
      </FormSheet>

      {/* Sheet 3: Tambah / Ubah Katalog Kompetensi (Admin & Manager) */}
      <FormSheet
        open={catalogSheetOpen}
        onOpenChange={setCatalogSheetOpen}
        title={editingCatalog ? 'Ubah Katalog Kompetensi' : 'Tambah Kompetensi Baru'}
        description="Kelola daftar kompetensi standar yang digunakan untuk pemetaan kesenjangan tim."
        headerBadge={
          editingCatalog && (
            <>
              <IssueKeyChip prefix="CMP" id={editingCatalog.id} />
              <Badge variant="secondary" className="text-xs font-normal">
                {editingCatalog.category || '-'}
              </Badge>
            </>
          )
        }
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCatalogSheetOpen(false)}
              disabled={catalogSubmitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="default"
              form="competency-catalog-form"
              disabled={catalogSubmitting}
            >
              {catalogSubmitting && <Spinner data-icon="inline-start" />}
              {catalogSubmitting
                ? 'Menyimpan...'
                : editingCatalog
                  ? 'Simpan Perubahan'
                  : 'Tambah Kompetensi'}
            </Button>
          </>
        }
      >
        <form
          id="competency-catalog-form"
          onSubmit={handleCatalogSubmit}
          className="flex flex-col gap-5"
        >
          <AnimatePresence initial={false}>
            {catalogFormError && (
              <motion.div
                key="catalog-form-error"
                role="alert"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                className="flex items-start gap-2.5 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{catalogFormError}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cat-name" className="text-xs font-semibold">
              Nama Kompetensi <span className="text-danger">*</span>
            </Label>
            <Input
              id="cat-name"
              value={catalogForm.name}
              onChange={(e) =>
                setCatalogForm((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="Contoh: Arsitektur Cloud & Keamanan API"
              className="h-9 rounded-[6px]"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cat-category" className="text-xs font-semibold">
              Kategori <span className="text-danger">*</span>
            </Label>
            <Input
              id="cat-category"
              value={catalogForm.category}
              onChange={(e) =>
                setCatalogForm((prev) => ({ ...prev, category: e.target.value }))
              }
              placeholder="Contoh: Teknis, Kepemimpinan, Operasional"
              className="h-9 rounded-[6px]"
              required
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {SUGGESTED_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatalogForm((prev) => ({ ...prev, category: cat }))}
                  className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-hover-surface hover:text-foreground"
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cat-description" className="text-xs font-semibold">
              Deskripsi
            </Label>
            <Textarea
              id="cat-description"
              rows={3}
              value={catalogForm.description}
              onChange={(e) =>
                setCatalogForm((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Jelaskan ruang lingkup keterampilan dan indikator penguasaannya..."
              className="rounded-[6px]"
            />
          </div>
        </form>
      </FormSheet>

      {/* Dialog Konfirmasi Hapus Penilaian */}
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
        onConfirm={handleConfirmDeleteAssessment}
      />

      {/* Dialog Konfirmasi Hapus Katalog Kompetensi */}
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
        onConfirm={handleConfirmDeleteCatalog}
      />
    </AppShell>
  );
}
