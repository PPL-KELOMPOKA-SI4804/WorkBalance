import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Briefcase,
  Edit3,
  Plus,
  RotateCcw,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import {
  markWorkspaceMutated,
  useRouteIsActive,
} from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatDate, toApiDate, toISODateLocal } from '@/lib/format';
import { getInitials, ROLE_LABELS, ROLE_TONES } from '@/lib/navigation';
import { extractApiError } from '@/services/api';
import { departmentService } from '@/services/departmentService';
import { employeeService } from '@/services/employeeService';
import { positionService } from '@/services/positionService';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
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

function emptyEmployeeForm(departments, positions, employmentTypes) {
  return {
    employee_code: '',
    full_name: '',
    email: '',
    password: '',
    role: 'employee',
    department_id: departments[0]?.id ? String(departments[0].id) : '',
    position_id: positions[0]?.id ? String(positions[0].id) : '',
    employment_type_id: employmentTypes[0]?.id ? String(employmentTypes[0].id) : '',
    join_date: toISODateLocal(),
    status: 'active',
  };
}

function emptyTypeForm() {
  return {
    name: '',
    work_days_per_week: '5',
    normal_weekly_hours: '40',
  };
}

function getDailyOvertimeThreshold(typeItem) {
  if (typeItem?.max_daily_hours !== undefined && typeItem?.max_daily_hours !== null) {
    return Number(typeItem.max_daily_hours);
  }
  return Number(typeItem?.work_days_per_week) === 6 ? 7 : 8;
}

export default function EmployeesPage({ readOnly = false }) {
  const shouldReduceMotion = useReducedMotion();
  const [searchParams] = useSearchParams();
  const isRouteActive = useRouteIsActive();

  const [activeTab, setActiveTab] = useState(() =>
    searchParams.get('tab') === 'employment-types' ? 'employment-types' : 'employees'
  );

  useEffect(() => {
    if (!isRouteActive) return;
    setActiveTab(
      searchParams.get('tab') === 'employment-types'
        ? 'employment-types'
        : 'employees'
    );
  }, [isRouteActive, searchParams]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [employees, setEmployees] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    employment_types_count: 0,
  });
  const [employmentTypes, setEmploymentTypes] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [positions, setPositions] = useState([]);

  // Filters
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [typeSearch, setTypeSearch] = useState('');

  // Detail FormSheet State
  const [detailEmployee, setDetailEmployee] = useState(null);
  const [detailType, setDetailType] = useState(null);

  // Employee FormSheet State
  const [employeeSheetOpen, setEmployeeSheetOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [employeeForm, setEmployeeForm] = useState(emptyEmployeeForm([], [], []));
  const [employeeFormError, setEmployeeFormError] = useState('');
  const [employeeFieldErrors, setEmployeeFieldErrors] = useState({});
  const [employeeSubmitting, setEmployeeSubmitting] = useState(false);

  // Delete Employee ConfirmDialog State
  const [deletingEmployee, setDeletingEmployee] = useState(null);
  const [deleteEmployeeLoading, setDeleteEmployeeLoading] = useState(false);

  // Employment Type FormSheet State
  const [typeSheetOpen, setTypeSheetOpen] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [typeForm, setTypeForm] = useState(emptyTypeForm());
  const [typeFormError, setTypeFormError] = useState('');
  const [typeFieldErrors, setTypeFieldErrors] = useState({});
  const [typeSubmitting, setTypeSubmitting] = useState(false);

  // Delete Employment Type ConfirmDialog State
  const [deletingType, setDeletingType] = useState(null);
  const [deleteTypeLoading, setDeleteTypeLoading] = useState(false);

  const loadAllData = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    try {
      const [empRes, typesRes, deptRes, posRes] = await Promise.all([
        employeeService.getEmployees({
          search: debouncedSearch,
          status: statusFilter,
          department_id: departmentFilter,
          employment_type_id: typeFilter,
        }),
        employeeService.getEmploymentTypes(),
        departmentService.getDepartments(),
        positionService.getPositions(),
      ]);

      setEmployees(empRes.employees || []);
      setSummary(
        empRes.summary || {
          total: 0,
          active: 0,
          inactive: 0,
          employment_types_count: (typesRes || []).length,
        }
      );
      setEmploymentTypes(typesRes || []);
      setDepartments(deptRes || []);
      setPositions(posRes || []);
      setHasLoaded(true);
    } catch (err) {
      if (!silent) {
        setErrorMsg(extractApiError(err, 'Gagal memuat data master pegawai.').message);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [debouncedSearch, statusFilter, departmentFilter, typeFilter]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }));

  const hasActiveFilters = useMemo(
    () => Boolean(search.trim() || statusFilter || departmentFilter || typeFilter),
    [search, statusFilter, departmentFilter, typeFilter]
  );

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setDepartmentFilter('');
    setTypeFilter('');
  };

  // Employee CRUD Handlers
  const openCreateEmployeeSheet = useCallback(() => {
    setEditingEmployee(null);
    setEmployeeForm(emptyEmployeeForm(departments, positions, employmentTypes));
    setEmployeeFormError('');
    setEmployeeFieldErrors({});
    setEmployeeSheetOpen(true);
  }, [departments, positions, employmentTypes]);

  const openEditEmployeeSheet = useCallback((emp) => {
    setEditingEmployee(emp);
    setEmployeeForm({
      employee_code: emp.employee_code || '',
      full_name: emp.full_name || '',
      email: emp.user_account?.email || '',
      password: '',
      role: emp.user_account?.role || 'employee',
      department_id: String(emp.department_id || ''),
      position_id: String(emp.position_id || ''),
      employment_type_id: String(emp.employment_type_id || ''),
      join_date: toApiDate(emp.join_date),
      status: emp.status || 'active',
    });
    setEmployeeFormError('');
    setEmployeeFieldErrors({});
    setEmployeeSheetOpen(true);
  }, []);

  const updateEmployeeField = (field, value) => {
    setEmployeeForm((prev) => ({ ...prev, [field]: value }));
    setEmployeeFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleEmployeeSubmit = async (e) => {
    e.preventDefault();
    setEmployeeFormError('');

    const nextFieldErrors = {};
    const trimmedCode = employeeForm.employee_code.trim();
    const trimmedName = employeeForm.full_name.trim();
    const trimmedEmail = employeeForm.email.trim();
    const trimmedPassword = employeeForm.password.trim();
    const requiresPassword =
      Boolean(trimmedEmail) && (!editingEmployee || !editingEmployee.user_account?.id);

    if (!trimmedCode) {
      nextFieldErrors.employee_code = 'Kode pegawai wajib diisi.';
    }
    if (!trimmedName) {
      nextFieldErrors.full_name = 'Nama lengkap wajib diisi.';
    }
    if (!employeeForm.department_id) {
      nextFieldErrors.department_id = 'Departemen wajib dipilih.';
    }
    if (!employeeForm.position_id) {
      nextFieldErrors.position_id = 'Jabatan / posisi wajib dipilih.';
    }
    if (!employeeForm.employment_type_id) {
      nextFieldErrors.employment_type_id = 'Jenis kepegawaian wajib dipilih.';
    }

    const joinDate = toApiDate(employeeForm.join_date);
    if (!joinDate) {
      nextFieldErrors.join_date = 'Tanggal bergabung wajib dipilih.';
    }

    if (requiresPassword && !trimmedPassword) {
      nextFieldErrors.password =
        'Kata sandi minimal 8 karakter wajib diisi saat membuat akun login baru.';
    } else if (trimmedPassword && trimmedPassword.length < 8) {
      nextFieldErrors.password = 'Kata sandi minimal 8 karakter.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setEmployeeFieldErrors(nextFieldErrors);
      setEmployeeFormError('Periksa kembali isian formulir yang ditandai.');
      return;
    }

    setEmployeeFieldErrors({});
    setEmployeeSubmitting(true);

    const payload = {
      employee_code: trimmedCode,
      full_name: trimmedName,
      department_id: Number(employeeForm.department_id),
      position_id: Number(employeeForm.position_id),
      employment_type_id: Number(employeeForm.employment_type_id),
      join_date: joinDate,
      status: employeeForm.status,
      role: employeeForm.role,
    };

    if (trimmedEmail) {
      payload.email = trimmedEmail;
    }

    if (trimmedPassword) {
      payload.password = trimmedPassword;
    }

    try {
      if (editingEmployee) {
        const res = await employeeService.updateEmployee(editingEmployee.id, payload);
        toast.success(res.message || 'Data pegawai berhasil diperbarui.');
      } else {
        const res = await employeeService.createEmployee(payload);
        toast.success(res.message || 'Data pegawai berhasil ditambahkan.');
      }
      setEmployeeSheetOpen(false);
      markWorkspaceMutated('employees');
      await loadAllData({ silent: true });
    } catch (err) {
      const apiErr = extractApiError(err, 'Gagal menyimpan data pegawai.');
      setEmployeeFormError(apiErr.message);
      setEmployeeFieldErrors(apiErr.errors || {});
    } finally {
      setEmployeeSubmitting(false);
    }
  };

  const handleConfirmDeleteEmployee = async () => {
    if (!deletingEmployee) return;
    setDeleteEmployeeLoading(true);

    try {
      const targetId = deletingEmployee.id;
      const res = await employeeService.deleteEmployee(targetId);
      toast.success(res.message || 'Data pegawai berhasil dihapus.');
      setDeletingEmployee(null);
      setDetailEmployee((prev) => (prev?.id === targetId ? null : prev));
      markWorkspaceMutated('employees');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal menghapus pegawai.').message);
      setDeletingEmployee(null);
    } finally {
      setDeleteEmployeeLoading(false);
    }
  };

  // Employment Type CRUD Handlers
  const openCreateTypeSheet = useCallback(() => {
    setEditingType(null);
    setTypeForm(emptyTypeForm());
    setTypeFormError('');
    setTypeFieldErrors({});
    setTypeSheetOpen(true);
  }, []);

  const openEditTypeSheet = useCallback((typeItem) => {
    setEditingType(typeItem);
    setTypeForm({
      name: typeItem.name || '',
      work_days_per_week: String(typeItem.work_days_per_week || 5),
      normal_weekly_hours: String(typeItem.normal_weekly_hours || 40),
    });
    setTypeFormError('');
    setTypeFieldErrors({});
    setTypeSheetOpen(true);
  }, []);

  const updateTypeField = (field, value) => {
    setTypeForm((prev) => ({ ...prev, [field]: value }));
    setTypeFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleTypeSubmit = async (e) => {
    e.preventDefault();
    setTypeFormError('');

    const nextFieldErrors = {};
    const trimmedName = typeForm.name.trim();
    const weeklyHours = Number(typeForm.normal_weekly_hours);

    if (!trimmedName) {
      nextFieldErrors.name = 'Nama jenis kepegawaian wajib diisi.';
    }
    if (!Number.isFinite(weeklyHours) || weeklyHours < 1 || weeklyHours > 80) {
      nextFieldErrors.normal_weekly_hours = 'Jam normal mingguan harus antara 1 hingga 80 jam.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setTypeFieldErrors(nextFieldErrors);
      setTypeFormError('Periksa kembali isian formulir yang ditandai.');
      return;
    }

    setTypeFieldErrors({});
    setTypeSubmitting(true);

    const payload = {
      name: trimmedName,
      work_days_per_week: Number(typeForm.work_days_per_week),
      normal_weekly_hours: weeklyHours,
    };

    try {
      if (editingType) {
        const res = await employeeService.updateEmploymentType(editingType.id, payload);
        toast.success(res.message || 'Jenis kepegawaian berhasil diperbarui.');
      } else {
        const res = await employeeService.createEmploymentType(payload);
        toast.success(res.message || 'Jenis kepegawaian berhasil ditambahkan.');
      }
      setTypeSheetOpen(false);
      markWorkspaceMutated('employees');
      await loadAllData({ silent: true });
    } catch (err) {
      const apiErr = extractApiError(err, 'Gagal menyimpan jenis kepegawaian.');
      setTypeFormError(apiErr.message);
      setTypeFieldErrors(apiErr.errors || {});
    } finally {
      setTypeSubmitting(false);
    }
  };

  const handleConfirmDeleteType = async () => {
    if (!deletingType) return;
    setDeleteTypeLoading(true);

    try {
      const targetId = deletingType.id;
      const res = await employeeService.deleteEmploymentType(targetId);
      toast.success(res.message || 'Jenis kepegawaian berhasil dihapus.');
      setDeletingType(null);
      setDetailType((prev) => (prev?.id === targetId ? null : prev));
      markWorkspaceMutated('employees');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Jenis kepegawaian tidak dapat dihapus.').message);
      setDeletingType(null);
    } finally {
      setDeleteTypeLoading(false);
    }
  };

  // DataTable Columns: Employees
  const employeeColumns = useMemo(() => {
    const baseColumns = [
      {
        accessorKey: 'employee_code',
        header: 'Kode',
        size: 110,
        minSize: 88,
        maxSize: 180,
        cell: ({ row }) => (
          <IssueKeyChip
            code={row.original.employee_code}
            size="sm"
            title={row.original.employee_code}
          />
        ),
      },
      {
        accessorFn: (row) => row.full_name || '',
        id: 'employee',
        header: 'Nama Lengkap',
        size: 215,
        minSize: 145,
        maxSize: 380,
        cell: ({ row }) => {
          const emp = row.original;
          return (
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar className="size-8 shrink-0 border border-border">
                <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                  {getInitials(emp.full_name, emp.user_account?.email)}
                </AvatarFallback>
              </Avatar>
              <span
                className="min-w-0 truncate text-sm font-medium text-foreground"
                title={emp.full_name}
              >
                {emp.full_name}
              </span>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => row.user_account?.email || '',
        id: 'email',
        header: 'Email',
        size: 230,
        minSize: 150,
        maxSize: 380,
        cell: ({ row }) => {
          const email = row.original.user_account?.email;
          return (
            <span
              className="block truncate text-sm text-muted-foreground"
              title={email || undefined}
            >
              {email || '-'}
            </span>
          );
        },
      },
      {
        accessorFn: (row) =>
          row.user_account?.role
            ? ROLE_LABELS[row.user_account.role] || row.user_account.role
            : '',
        id: 'role',
        header: 'Peran',
        size: 115,
        minSize: 90,
        maxSize: 180,
        cell: ({ row }) => {
          const role = row.original.user_account?.role;
          if (!role) {
            return <span className="block truncate text-sm text-muted-foreground">-</span>;
          }
          const label = ROLE_LABELS[role] || role;
          return (
            <StatusBadge
              tone={ROLE_TONES[role] || 'neutral'}
              label={label}
              showDot={false}
              className="max-w-full truncate"
            />
          );
        },
      },
      {
        accessorFn: (row) => row.department?.name || '',
        id: 'department',
        header: 'Departemen',
        size: 210,
        minSize: 135,
        maxSize: 360,
        cell: ({ row }) => {
          const dept = row.original.department;
          if (!dept) {
            return <span className="block truncate text-sm text-muted-foreground">-</span>;
          }
          const fullLabel = dept.code ? `${dept.code} - ${dept.name}` : dept.name;
          return (
            <div className="flex min-w-0 items-center gap-1.5" title={fullLabel}>
              {dept.code && <IssueKeyChip code={dept.code} size="sm" />}
              <span className="min-w-0 truncate text-sm text-foreground">{dept.name}</span>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => row.position?.title || '',
        id: 'position',
        header: 'Jabatan',
        size: 215,
        minSize: 135,
        maxSize: 360,
        cell: ({ row }) => {
          const pos = row.original.position;
          if (!pos?.title) {
            return <span className="block truncate text-sm text-muted-foreground">-</span>;
          }
          const fullLabel = pos.level ? `${pos.title} (${pos.level})` : pos.title;
          return (
            <span className="block truncate text-sm text-foreground" title={fullLabel}>
              {pos.title}
              {pos.level && (
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                  · {pos.level}
                </span>
              )}
            </span>
          );
        },
      },
      {
        accessorFn: (row) => row.employment_type?.name || '',
        id: 'employment_type',
        header: 'Jenis Kerja',
        size: 175,
        minSize: 125,
        maxSize: 280,
        cell: ({ row }) => {
          const typeName = row.original.employment_type?.name;
          return (
            <span
              className="block truncate text-sm text-foreground"
              title={typeName || undefined}
            >
              {typeName || '-'}
            </span>
          );
        },
      },
      {
        accessorKey: 'join_date',
        header: 'Tgl Bergabung',
        size: 165,
        minSize: 130,
        maxSize: 240,
        cell: ({ row }) => {
          const formatted = formatDate(row.original.join_date);
          return (
            <span
              className="block truncate text-sm text-muted-foreground tabular-nums"
              title={formatted}
            >
              {formatted}
            </span>
          );
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        size: 115,
        minSize: 92,
        maxSize: 180,
        cell: ({ row }) => (
          <StatusBadge status={row.original.status === 'active' ? 'active' : 'inactive'} />
        ),
      },
    ];

    if (!readOnly) {
      baseColumns.push({
        id: 'actions',
        header: () => <span className="sr-only">Aksi</span>,
        enableSorting: false,
        enableResizing: false,
        size: 64,
        minSize: 56,
        maxSize: 72,
        cell: ({ row }) => {
          const emp = row.original;
          return (
            <RowActionsMenu
              ariaLabel={`Aksi untuk ${emp.full_name}`}
              items={[
                {
                  key: 'edit',
                  label: 'Ubah',
                  icon: Edit3,
                  onSelect: () => openEditEmployeeSheet(emp),
                },
                { type: 'separator' },
                {
                  key: 'delete',
                  label: 'Hapus',
                  icon: Trash2,
                  variant: 'destructive',
                  onSelect: () => setDeletingEmployee(emp),
                },
              ]}
            />
          );
        },
      });
    }

    return baseColumns;
  }, [readOnly, openEditEmployeeSheet]);

  // DataTable Columns: Employment Types
  const typeColumns = useMemo(() => {
    const baseColumns = [
      {
        accessorKey: 'name',
        header: 'Nama Kategori',
        size: 225,
        minSize: 145,
        maxSize: 400,
        cell: ({ row }) => (
          <div className="flex min-w-0 items-center gap-2" title={row.original.name}>
            <IssueKeyChip prefix="TYP" id={row.original.id} size="sm" />
            <span className="min-w-0 truncate text-sm font-medium text-foreground">
              {row.original.name}
            </span>
          </div>
        ),
      },
      {
        accessorKey: 'work_days_per_week',
        header: 'Hari / Minggu',
        size: 135,
        minSize: 100,
        maxSize: 220,
        cell: ({ row }) => {
          const label = `${row.original.work_days_per_week} hari`;
          return (
            <span className="block truncate text-sm text-foreground tabular-nums" title={label}>
              {label}
            </span>
          );
        },
      },
      {
        accessorKey: 'normal_weekly_hours',
        header: 'Jam / Minggu',
        size: 135,
        minSize: 100,
        maxSize: 220,
        cell: ({ row }) => {
          const label = `${row.original.normal_weekly_hours} jam`;
          return (
            <span
              className="block truncate text-sm font-medium text-foreground tabular-nums"
              title={label}
            >
              {label}
            </span>
          );
        },
      },
      {
        accessorFn: (row) => (Number(row.work_days_per_week) >= 6 ? 7 : 8),
        id: 'normal_daily_hours',
        header: 'Jam / Hari',
        size: 125,
        minSize: 95,
        maxSize: 200,
        cell: ({ row }) => {
          const label =
            Number(row.original.work_days_per_week) >= 6 ? '7 jam/hr' : '8 jam/hr';
          return (
            <span
              className="block truncate text-sm text-muted-foreground tabular-nums"
              title={label}
            >
              {label}
            </span>
          );
        },
      },
      {
        accessorFn: (row) => Number(row.employees_count || 0),
        id: 'employees_count',
        header: 'Pegawai',
        size: 115,
        minSize: 90,
        maxSize: 200,
        cell: ({ row }) => {
          const label = `${Number(row.original.employees_count || 0)} pegawai`;
          return (
            <span
              className="block truncate text-sm font-medium text-foreground tabular-nums"
              title={label}
            >
              {label}
            </span>
          );
        },
      },
      {
        accessorKey: 'updated_at',
        header: 'Diperbarui',
        size: 165,
        minSize: 130,
        maxSize: 240,
        cell: ({ row }) => {
          const formatted = formatDate(row.original.updated_at);
          return (
            <span
              className="block truncate text-sm text-muted-foreground tabular-nums"
              title={formatted}
            >
              {formatted}
            </span>
          );
        },
      },
    ];

    if (!readOnly) {
      baseColumns.push({
        id: 'actions',
        header: () => <span className="sr-only">Aksi</span>,
        enableSorting: false,
        enableResizing: false,
        size: 64,
        minSize: 56,
        maxSize: 72,
        cell: ({ row }) => {
          const typeItem = row.original;
          const inUse = Number(typeItem.employees_count || 0) > 0;
          return (
            <RowActionsMenu
              ariaLabel={`Aksi untuk ${typeItem.name}`}
              items={[
                {
                  key: 'edit',
                  label: 'Ubah',
                  icon: Edit3,
                  onSelect: () => openEditTypeSheet(typeItem),
                },
                { type: 'separator' },
                {
                  key: 'delete',
                  label: 'Hapus',
                  icon: Trash2,
                  variant: 'destructive',
                  title: inUse
                    ? 'Masih digunakan oleh pegawai (penghapusan ditolak sistem)'
                    : 'Hapus Jenis Kepegawaian',
                  onSelect: () => setDeletingType(typeItem),
                },
              ]}
            />
          );
        },
      });
    }

    return baseColumns;
  }, [readOnly, openEditTypeSheet]);

  const activePercent =
    summary.total > 0 ? Math.round((Number(summary.active || 0) / summary.total) * 100) : 0;

  return (
    <AppShell
      title={
        activeTab === 'employment-types'
          ? 'Jenis Kepegawaian'
          : readOnly
            ? 'Direktori Pegawai'
            : 'Pegawai'
      }
      breadcrumb={readOnly ? 'Organisasi' : 'Master Data'}
    >
      <div className="flex flex-col gap-6">
        {/* Row 1: 4 KPI Summary Cards */}
        {loading && !hasLoaded ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-32 rounded-[8px]" />
            ))}
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiStatCard
              label="Total Pegawai"
              value={summary.total}
              unit="pegawai"
              icon={Users}
              hint="Seluruh unit"
            />

            <KpiStatCard
              label="Pegawai Aktif"
              value={summary.active}
              unit="pegawai"
              icon={UserCheck}
              status="active"
              statusLabel={`${activePercent}% dari total`}
            />

            <KpiStatCard
              label="Pegawai Nonaktif"
              value={summary.inactive}
              unit="pegawai"
              icon={UserMinus}
              status={Number(summary.inactive || 0) > 0 ? 'inactive' : 'active'}
              statusLabel={Number(summary.inactive || 0) > 0 ? 'Akses nonaktif' : 'Semua aktif'}
            />

            <KpiStatCard
              label="Jenis Kepegawaian"
              value={summary.employment_types_count}
              unit="kategori"
              icon={Briefcase}
              hint="Standar jam kerja"
            />
          </section>
        )}

        {/* Row 2: Active Module View synced with WorkspaceNavTabs */}
        {activeTab === 'employment-types' ? (
          <DataTable
            title="Jenis Kepegawaian"
            countLabel="kategori"
            columns={typeColumns}
            data={employmentTypes}
            loading={loading}
            error={errorMsg}
            onRetry={loadAllData}
            searchable
            searchPlaceholder="Cari jenis kepegawaian..."
            pageSize={10}
            onRowClick={(typeItem) => setDetailType(typeItem)}
            emptyTitle="Belum ada jenis kepegawaian"
            emptyDescription="Tambahkan kategori hubungan kerja untuk menetapkan standar hari dan jam kerja normal."
            emptyAction={
              !readOnly ? (
                <Button
                  variant="default"
                  size="sm"
                  onClick={openCreateTypeSheet}
                  className="h-8 rounded-[6px] px-3 text-xs"
                >
                  <Plus data-icon="inline-start" className="size-4" />
                  Tambah Jenis Kepegawaian
                </Button>
              ) : undefined
            }
            actionsSlot={
              !readOnly ? (
                <Button
                  variant="default"
                  size="sm"
                  onClick={openCreateTypeSheet}
                  className="h-8 rounded-[6px] px-3 text-xs"
                >
                  <Plus data-icon="inline-start" className="size-4" />
                  Tambah Jenis Kepegawaian
                </Button>
              ) : undefined
            }
          />
        ) : (
          <DataTable
            title="Pegawai"
              countLabel="pegawai"
              columns={employeeColumns}
              data={employees}
              loading={loading}
              error={errorMsg}
              onRetry={loadAllData}
              searchable
              searchValue={search}
              onSearchChange={setSearch}
              searchPlaceholder="Cari nama, kode, atau email..."
              pageSize={10}
              onRowClick={(emp) => setDetailEmployee(emp)}
              emptyTitle={
                hasActiveFilters
                  ? 'Tidak ada pegawai yang sesuai filter'
                  : 'Belum ada pegawai'
              }
              emptyDescription={
                hasActiveFilters
                  ? 'Coba ubah kata kunci pencarian atau setel ulang filter yang aktif.'
                  : 'Tambahkan data pegawai pertama untuk mulai memantau kondisi kerja tim.'
              }
              emptyAction={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {hasActiveFilters && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={resetFilters}
                      className="h-8 rounded-[6px] text-xs"
                    >
                      <RotateCcw data-icon="inline-start" className="size-4" />
                      Setel Ulang Filter
                    </Button>
                  )}
                  {!readOnly && (
                    <Button
                      variant="default"
                      size="sm"
                      onClick={openCreateEmployeeSheet}
                      className="h-8 rounded-[6px] px-3 text-xs"
                    >
                      <Plus data-icon="inline-start" className="size-4" />
                      Tambah Pegawai
                    </Button>
                  )}
                </div>
              }
              filterSlot={
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    name="filter_status"
                    value={statusFilter || ALL_VALUE}
                    onValueChange={(val) => setStatusFilter(val === ALL_VALUE ? '' : val)}
                  >
                    <SelectTrigger
                      id="emp-filter-status"
                      className="h-8 w-36 rounded-[6px] text-xs data-[size=default]:h-8"
                      aria-label="Filter Status Pegawai"
                    >
                      <SelectValue placeholder="Semua Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                        <SelectItem value="active">Aktif</SelectItem>
                        <SelectItem value="inactive">Nonaktif</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>

                  <Select
                    name="filter_department"
                    value={departmentFilter || ALL_VALUE}
                    onValueChange={(val) => setDepartmentFilter(val === ALL_VALUE ? '' : val)}
                  >
                    <SelectTrigger
                      id="emp-filter-department"
                      className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
                      aria-label="Filter Departemen"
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

                  <Select
                    name="filter_employment_type"
                    value={typeFilter || ALL_VALUE}
                    onValueChange={(val) => setTypeFilter(val === ALL_VALUE ? '' : val)}
                  >
                    <SelectTrigger
                      id="emp-filter-type"
                      className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
                      aria-label="Filter Jenis Kepegawaian"
                    >
                      <SelectValue placeholder="Semua Kepegawaian" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={ALL_VALUE}>Semua Kepegawaian</SelectItem>
                        {employmentTypes.map((typeItem) => (
                          <SelectItem key={typeItem.id} value={String(typeItem.id)}>
                            {typeItem.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>

                  <AnimatePresence initial={false}>
                    {hasActiveFilters && (
                      <motion.div
                        key="emp-reset-filter"
                        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                        transition={{ duration: 0.15 }}
                      >
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={resetFilters}
                          className="h-8 rounded-[6px] text-xs"
                        >
                          <RotateCcw data-icon="inline-start" className="size-4" />
                          Reset
                        </Button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              }
              actionsSlot={
                !readOnly ? (
                  <Button
                    variant="default"
                    size="sm"
                    onClick={openCreateEmployeeSheet}
                    className="h-8 rounded-[6px] px-3 text-xs"
                  >
                    <Plus data-icon="inline-start" className="size-4" />
                    Tambah Pegawai
                  </Button>
                ) : undefined
              }
            />
          </TabsContent>

          {/* Tab 2: Jenis Kepegawaian */}
          <TabsContent value="employment-types">
            <DataTable
              title="Jenis Kepegawaian"
              countLabel="kategori"
              columns={typeColumns}
              data={employmentTypes}
              loading={loading}
              error={errorMsg}
              onRetry={loadAllData}
              searchable
              searchValue={typeSearch}
              onSearchChange={setTypeSearch}
              searchPlaceholder="Cari jenis kepegawaian..."
              pageSize={10}
              onRowClick={(typeItem) => setDetailType(typeItem)}
              emptyTitle={
                typeSearch.trim()
                  ? 'Tidak ada jenis kepegawaian yang sesuai pencarian'
                  : 'Belum ada jenis kepegawaian'
              }
              emptyDescription={
                typeSearch.trim()
                  ? 'Coba ubah kata kunci pencarian atau setel ulang pencarian.'
                  : 'Tambahkan kategori hubungan kerja untuk menetapkan standar hari dan jam kerja normal.'
              }
              emptyAction={
                !readOnly ? (
                  <Button
                    variant="default"
                    size="sm"
                    onClick={openCreateTypeSheet}
                    className="h-8 rounded-[6px] px-3 text-xs"
                  >
                    <Plus data-icon="inline-start" className="size-4" />
                    Tambah Jenis Kepegawaian
                  </Button>
                ) : undefined
              }
              actionsSlot={
                !readOnly ? (
                  <Button
                    variant="default"
                    size="sm"
                    onClick={openCreateTypeSheet}
                    className="h-8 rounded-[6px] px-3 text-xs"
                  >
                    <Plus data-icon="inline-start" className="size-4" />
                    Tambah Jenis Kepegawaian
                  </Button>
                ) : undefined
              }
            />
          </TabsContent>
        </Tabs>
      </div>

      {/* FormSheet: Employee Detail */}
      <FormSheet
        open={Boolean(detailEmployee)}
        onOpenChange={(open) => {
          if (!open) setDetailEmployee(null);
        }}
        title="Detail Pegawai"
        description={
          detailEmployee ? `Profil kepegawaian dan informasi akun ${detailEmployee.full_name}.` : undefined
        }
        headerBadge={
          detailEmployee && (
            <>
              <IssueKeyChip code={detailEmployee.employee_code} />
              <StatusBadge
                status={detailEmployee.status === 'active' ? 'active' : 'inactive'}
              />
            </>
          )
        }
        metaTitle="Informasi Kepegawaian"
        metaPanel={
          detailEmployee && (
            <dl className="flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Peran</dt>
                <dd className="text-right font-medium text-foreground">
                  {detailEmployee.user_account?.role ? (
                    <StatusBadge
                      tone={ROLE_TONES[detailEmployee.user_account.role] || 'neutral'}
                      label={
                        ROLE_LABELS[detailEmployee.user_account.role] ||
                        detailEmployee.user_account.role
                      }
                      showDot={false}
                    />
                  ) : (
                    'Belum memiliki akun'
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Departemen</dt>
                <dd className="flex items-center gap-1.5 text-right font-medium text-foreground">
                  {detailEmployee.department?.code && (
                    <IssueKeyChip code={detailEmployee.department.code} size="sm" />
                  )}
                  <span>{detailEmployee.department?.name || '-'}</span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Jabatan</dt>
                <dd className="text-right font-medium text-foreground">
                  {detailEmployee.position?.title || '-'}
                  {detailEmployee.position?.level ? ` · ${detailEmployee.position.level}` : ''}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Jenis Kepegawaian</dt>
                <dd className="text-right font-medium text-foreground">
                  {detailEmployee.employment_type?.name || '-'}
                </dd>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Tanggal Bergabung</dt>
                <dd className="text-right font-medium text-foreground tabular-nums">
                  {formatDate(detailEmployee.join_date)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge
                    status={detailEmployee.status === 'active' ? 'active' : 'inactive'}
                  />
                </dd>
              </div>
            </dl>
          )
        }
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDetailEmployee(null)}
            >
              Tutup
            </Button>
            {!readOnly && detailEmployee && (
              <Button
                type="button"
                variant="default"
                onClick={() => {
                  const target = detailEmployee;
                  setDetailEmployee(null);
                  openEditEmployeeSheet(target);
                }}
              >
                <Edit3 data-icon="inline-start" className="size-4" />
                Ubah Pegawai
              </Button>
            )}
          </>
        }
      >
        {detailEmployee && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-3.5 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5">
              <Avatar className="size-11 shrink-0 border border-border">
                <AvatarFallback className="bg-[var(--ds-background-selected)] text-sm font-semibold text-[var(--ds-text-selected)]">
                  {getInitials(detailEmployee.full_name, detailEmployee.user_account?.email)}
                </AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-col gap-1">
                <h4 className="truncate font-heading text-base font-bold tracking-[-0.02em] text-foreground">
                  {detailEmployee.full_name}
                </h4>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <IssueKeyChip code={detailEmployee.employee_code} size="sm" />
                  {detailEmployee.position?.title && (
                    <span className="truncate">{detailEmployee.position.title}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Akun &amp; Akses
              </h5>
              <dl className="grid grid-cols-1 gap-4 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm sm:grid-cols-2">
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Email Akun</dt>
                  <dd className="break-all font-medium text-foreground">
                    {detailEmployee.user_account?.email || 'Tanpa akun login'}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Status Akun / Peran</dt>
                  <dd className="font-medium text-foreground">
                    {detailEmployee.user_account?.role
                      ? ROLE_LABELS[detailEmployee.user_account.role] ||
                        detailEmployee.user_account.role
                      : 'Belum memiliki akun'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-col gap-2">
              <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Ringkasan Struktur Kerja
              </h5>
              <dl className="grid grid-cols-1 gap-4 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm sm:grid-cols-2">
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Standar Jam Mingguan</dt>
                  <dd className="font-medium text-foreground tabular-nums">
                    {detailEmployee.employment_type
                      ? `${detailEmployee.employment_type.work_days_per_week} hari/minggu · ${detailEmployee.employment_type.normal_weekly_hours} jam/minggu`
                      : '-'}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Ambang Lembur Harian</dt>
                  <dd className="font-medium text-foreground tabular-nums">
                    {detailEmployee.employment_type
                      ? `> ${getDailyOvertimeThreshold(detailEmployee.employment_type)} jam/hari`
                      : '-'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        )}
      </FormSheet>

      {/* FormSheet: Employment Type Detail */}
      <FormSheet
        open={Boolean(detailType)}
        onOpenChange={(open) => {
          if (!open) setDetailType(null);
        }}
        title="Detail Jenis Kepegawaian"
        description="Standar hari kerja dan ambang lembur harian sesuai PP No. 35/2021."
        headerBadge={
          detailType && <IssueKeyChip prefix="TYP" id={detailType.id} />
        }
        metaTitle="Parameter Jadwal"
        metaPanel={
          detailType && (
            <dl className="flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Hari / Minggu</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {detailType.work_days_per_week} hari/minggu
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Jam / Minggu</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {detailType.normal_weekly_hours} jam/minggu
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Jam / Hari</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  &gt; {getDailyOvertimeThreshold(detailType)} jam/hari
                </dd>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Jumlah Pegawai</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {Number(detailType.employees_count || 0)} pegawai
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Diperbarui</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {formatDate(detailType.updated_at)}
                </dd>
              </div>
            </dl>
          )
        }
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDetailType(null)}
            >
              Tutup
            </Button>
            {!readOnly && detailType && (
              <Button
                type="button"
                variant="default"
                onClick={() => {
                  const target = detailType;
                  setDetailType(null);
                  openEditTypeSheet(target);
                }}
              >
                <Edit3 data-icon="inline-start" className="size-4" />
                Ubah Kategori
              </Button>
            )}
          </>
        }
      >
        {detailType && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <h4 className="font-heading text-base font-bold tracking-[-0.02em] text-foreground">
                {detailType.name}
              </h4>
              <p className="text-xs text-muted-foreground">
                Acuan standar waktu kerja untuk perhitungan kapasitas dan lembur pegawai.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Aturan Jam Kerja Normal &amp; PP No. 35/2021
              </h5>
              <div className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed text-foreground">
                <p className="tabular-nums">
                  Pola kerja <span className="font-semibold">{detailType.work_days_per_week} hari/minggu</span>{' '}
                  menetapkan batas jam kerja normal sebesar{' '}
                  <span className="font-semibold">{getDailyOvertimeThreshold(detailType)} jam/hari</span>{' '}
                  dan{' '}
                  <span className="font-semibold">{detailType.normal_weekly_hours} jam/minggu</span>.
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  Sesuai PP No. 35/2021, jam kerja di atas batas harian tersebut dihitung sebagai lembur harian, sedangkan akumulasi jam mingguan &gt;= 55 jam atau lembur mingguan &gt; 18 jam akan memicu status risiko tinggi.
                </p>
              </div>
            </div>
          </div>
        )}
      </FormSheet>

      {/* FormSheet: Create / Edit Employee */}
      <FormSheet
        open={employeeSheetOpen}
        onOpenChange={(open) => {
          if (!employeeSubmitting) setEmployeeSheetOpen(open);
        }}
        title={editingEmployee ? 'Ubah Pegawai' : 'Tambah Pegawai'}
        description={
          editingEmployee
            ? `Perbarui profil kepegawaian dan akses akun untuk ${editingEmployee.full_name}.`
            : 'Daftarkan profil pegawai baru beserta akun login dan peran aksesnya.'
        }
        headerBadge={
          editingEmployee ? (
            <IssueKeyChip code={editingEmployee.employee_code} />
          ) : undefined
        }
        size="lg"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEmployeeSheetOpen(false)}
              disabled={employeeSubmitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="default"
              form="employee-form"
              disabled={employeeSubmitting}
            >
              {employeeSubmitting && <Spinner data-icon="inline-start" />}
              {employeeSubmitting
                ? 'Menyimpan...'
                : editingEmployee
                  ? 'Simpan Perubahan'
                  : 'Simpan Pegawai'}
            </Button>
          </>
        }
      >
        <form id="employee-form" onSubmit={handleEmployeeSubmit} className="flex flex-col gap-6">
          <AnimatePresence initial={false}>
            {employeeFormError && (
              <motion.div
                key="employee-form-error"
                role="alert"
                initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="flex items-start gap-2 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{employeeFormError}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col gap-4">
            <p className="text-xs font-semibold text-foreground">Identitas &amp; Penempatan</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="emp-code" className="text-xs font-semibold">
                  Kode Pegawai <span className="text-danger">*</span>
                </Label>
                <Input
                  id="emp-code"
                  name="employee_code"
                  type="text"
                  required
                  value={employeeForm.employee_code}
                  onChange={(e) => updateEmployeeField('employee_code', e.target.value)}
                  placeholder="EMP-006"
                  className="h-9 rounded-[6px] tabular-nums"
                />
                {employeeFieldErrors.employee_code && (
                  <p id="emp-code-error" role="alert" className="text-xs text-danger">
                    {employeeFieldErrors.employee_code}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="emp-full-name" className="text-xs font-semibold">
                  Nama Lengkap <span className="text-danger">*</span>
                </Label>
                <Input
                  id="emp-full-name"
                  name="full_name"
                  type="text"
                  required
                  value={employeeForm.full_name}
                  onChange={(e) => updateEmployeeField('full_name', e.target.value)}
                  placeholder="Nama lengkap pegawai"
                  className="h-9 rounded-[6px]"
                />
                {employeeFieldErrors.full_name && (
                  <p id="emp-full-name-error" role="alert" className="text-xs text-danger">
                    {employeeFieldErrors.full_name}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="emp-department" className="text-xs font-semibold">
                  Departemen <span className="text-danger">*</span>
                </Label>
                <Select
                  name="department_id"
                  value={employeeForm.department_id || undefined}
                  onValueChange={(val) => updateEmployeeField('department_id', val)}
                >
                  <SelectTrigger
                    id="emp-department"
                    className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                  >
                    <SelectValue placeholder="Pilih Departemen" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={String(d.id)}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {employeeFieldErrors.department_id && (
                  <p id="emp-department-error" role="alert" className="text-xs text-danger">
                    {employeeFieldErrors.department_id}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="emp-position" className="text-xs font-semibold">
                  Jabatan / Posisi <span className="text-danger">*</span>
                </Label>
                <Select
                  name="position_id"
                  value={employeeForm.position_id || undefined}
                  onValueChange={(val) => updateEmployeeField('position_id', val)}
                >
                  <SelectTrigger
                    id="emp-position"
                    className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                  >
                    <SelectValue placeholder="Pilih Jabatan" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {positions.map((p) => (
                        <SelectItem key={p.id} value={String(p.id)}>
                          {p.title}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {employeeFieldErrors.position_id && (
                  <p id="emp-position-error" role="alert" className="text-xs text-danger">
                    {employeeFieldErrors.position_id}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="emp-type" className="text-xs font-semibold">
                  Jenis Kepegawaian <span className="text-danger">*</span>
                </Label>
                <Select
                  name="employment_type_id"
                  value={employeeForm.employment_type_id || undefined}
                  onValueChange={(val) => updateEmployeeField('employment_type_id', val)}
                >
                  <SelectTrigger
                    id="emp-type"
                    className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                  >
                    <SelectValue placeholder="Pilih Jenis Kepegawaian" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {employmentTypes.map((t) => (
                        <SelectItem key={t.id} value={String(t.id)}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {employeeFieldErrors.employment_type_id && (
                  <p id="emp-type-error" role="alert" className="text-xs text-danger">
                    {employeeFieldErrors.employment_type_id}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="emp-join-date" className="text-xs font-semibold">
                  Tanggal Bergabung <span className="text-danger">*</span>
                </Label>
                <DatePicker
                  id="emp-join-date"
                  value={employeeForm.join_date}
                  onChange={(val) => updateEmployeeField('join_date', val)}
                  ariaLabel="Tanggal Bergabung"
                  className="h-9 rounded-[6px]"
                />
                {employeeFieldErrors.join_date && (
                  <p id="emp-join-date-error" role="alert" className="text-xs text-danger">
                    {employeeFieldErrors.join_date}
                  </p>
                )}
              </div>
            </div>
          </div>

          <Separator />

          <div className="flex flex-col gap-4">
            <p className="text-xs font-semibold text-foreground">Akun &amp; Akses</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="emp-email" className="text-xs font-semibold">
                  Email Akun
                </Label>
                <Input
                  id="emp-email"
                  name="email"
                  type="email"
                  autoComplete="off"
                  value={employeeForm.email}
                  onChange={(e) => updateEmployeeField('email', e.target.value)}
                  placeholder="pegawai@workbalance.id"
                  className="h-9 rounded-[6px]"
                />
                {employeeFieldErrors.email && (
                  <p id="emp-email-error" role="alert" className="text-xs text-danger">
                    {employeeFieldErrors.email}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="emp-password" className="text-xs font-semibold">
                  {editingEmployee?.user_account?.id
                    ? 'Kata Sandi Baru (Opsional)'
                    : 'Kata Sandi Awal'}
                  {(!editingEmployee || !editingEmployee.user_account?.id) &&
                    employeeForm.email.trim() && <span className="ml-1 text-danger">*</span>}
                </Label>
                <Input
                  id="emp-password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required={
                    Boolean(employeeForm.email.trim()) &&
                    (!editingEmployee || !editingEmployee.user_account?.id)
                  }
                  value={employeeForm.password}
                  onChange={(e) => updateEmployeeField('password', e.target.value)}
                  placeholder={
                    editingEmployee?.user_account?.id
                      ? 'Kosongkan jika tidak mengubah sandi'
                      : 'Minimal 8 karakter (wajib jika email diisi)'
                  }
                  aria-invalid={Boolean(employeeFieldErrors.password)}
                  aria-describedby={
                    employeeFieldErrors.password ? 'emp-password-error' : undefined
                  }
                  className="h-9 rounded-[6px]"
                />
                {employeeFieldErrors.password && (
                  <p id="emp-password-error" role="alert" className="text-xs text-danger">
                    {employeeFieldErrors.password}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="emp-role" className="text-xs font-semibold">
                  Peran Akses (RBAC) <span className="text-danger">*</span>
                </Label>
                <Select
                  name="role"
                  value={employeeForm.role}
                  onValueChange={(val) => updateEmployeeField('role', val)}
                >
                  <SelectTrigger
                    id="emp-role"
                    className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                  >
                    <SelectValue placeholder="Pilih Peran" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="employee">Pegawai</SelectItem>
                      <SelectItem value="manager">Manajer</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {employeeFieldErrors.role && (
                  <p id="emp-role-error" role="alert" className="text-xs text-danger">
                    {employeeFieldErrors.role}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="emp-status" className="text-xs font-semibold">
                  Status Keaktifan <span className="text-danger">*</span>
                </Label>
                <Select
                  name="status"
                  value={employeeForm.status}
                  onValueChange={(val) => updateEmployeeField('status', val)}
                >
                  <SelectTrigger
                    id="emp-status"
                    className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                  >
                    <SelectValue placeholder="Pilih Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="active">Aktif</SelectItem>
                      <SelectItem value="inactive">Nonaktif</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {employeeFieldErrors.status && (
                  <p id="emp-status-error" role="alert" className="text-xs text-danger">
                    {employeeFieldErrors.status}
                  </p>
                )}
              </div>
            </div>
          </div>
        </form>
      </FormSheet>

      {/* ConfirmDialog: Delete Employee */}
      <ConfirmDialog
        open={Boolean(deletingEmployee)}
        onOpenChange={(open) => {
          if (!open && !deleteEmployeeLoading) setDeletingEmployee(null);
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
              <span className="mt-2.5 block rounded-xl border border-warning-border bg-warning-subtle px-3.5 py-2.5 text-xs text-warning">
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
        onConfirm={handleConfirmDeleteEmployee}
      />

      {/* FormSheet: Create / Edit Employment Type */}
      <FormSheet
        open={typeSheetOpen}
        onOpenChange={(open) => {
          if (!typeSubmitting) setTypeSheetOpen(open);
        }}
        title={editingType ? 'Ubah Jenis Kepegawaian' : 'Tambah Jenis Kepegawaian'}
        description="Tetapkan standar hari kerja dan jam kerja normal mingguan sesuai PP No. 35/2021."
        headerBadge={
          editingType ? <IssueKeyChip prefix="TYP" id={editingType.id} /> : undefined
        }
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTypeSheetOpen(false)}
              disabled={typeSubmitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="default"
              form="employment-type-form"
              disabled={typeSubmitting}
            >
              {typeSubmitting && <Spinner data-icon="inline-start" />}
              {typeSubmitting ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </>
        }
      >
        <form id="employment-type-form" onSubmit={handleTypeSubmit} className="flex flex-col gap-5">
          <AnimatePresence initial={false}>
            {typeFormError && (
              <motion.div
                key="type-form-error"
                role="alert"
                initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="flex items-start gap-2 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{typeFormError}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="type-name" className="text-xs font-semibold">
              Nama Jenis Kepegawaian <span className="text-danger">*</span>
            </Label>
            <Input
              id="type-name"
              name="name"
              type="text"
              required
              value={typeForm.name}
              onChange={(e) => updateTypeField('name', e.target.value)}
              placeholder="Misal: Tetap (PKWTT)"
              className="h-9 rounded-[6px]"
            />
            {typeFieldErrors.name && (
              <p id="type-name-error" role="alert" className="text-xs text-danger">
                {typeFieldErrors.name}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="type-work-days" className="text-xs font-semibold">
                Hari Kerja / Minggu <span className="text-danger">*</span>
              </Label>
              <Select
                name="work_days_per_week"
                value={typeForm.work_days_per_week}
                onValueChange={(val) => updateTypeField('work_days_per_week', val)}
              >
                <SelectTrigger
                  id="type-work-days"
                  className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                >
                  <SelectValue placeholder="Pilih Hari Kerja" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="5">5 Hari (8 jam/hari)</SelectItem>
                    <SelectItem value="6">6 Hari (7 jam/hari)</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
              {typeFieldErrors.work_days_per_week && (
                <p id="type-work-days-error" role="alert" className="text-xs text-danger">
                  {typeFieldErrors.work_days_per_week}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="type-weekly-hours" className="text-xs font-semibold">
                Jam Normal / Minggu <span className="text-danger">*</span>
              </Label>
              <Input
                id="type-weekly-hours"
                name="normal_weekly_hours"
                type="number"
                min={1}
                max={80}
                required
                value={typeForm.normal_weekly_hours}
                onChange={(e) => updateTypeField('normal_weekly_hours', e.target.value)}
                aria-invalid={Boolean(typeFieldErrors.normal_weekly_hours)}
                aria-describedby={
                  typeFieldErrors.normal_weekly_hours ? 'type-weekly-hours-error' : undefined
                }
                className="h-9 rounded-[6px] tabular-nums"
              />
              {typeFieldErrors.normal_weekly_hours && (
                <p id="type-weekly-hours-error" role="alert" className="text-xs text-danger">
                  {typeFieldErrors.normal_weekly_hours}
                </p>
              )}
            </div>
          </div>
        </form>
      </FormSheet>

      {/* ConfirmDialog: Delete Employment Type */}
      <ConfirmDialog
        open={Boolean(deletingType)}
        onOpenChange={(open) => {
          if (!open && !deleteTypeLoading) setDeletingType(null);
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
        onConfirm={handleConfirmDeleteType}
      />
    </AppShell>
  );
}
