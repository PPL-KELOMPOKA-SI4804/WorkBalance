import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Edit3,
  Plus,
  RotateCcw,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatDate } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { extractApiError } from '@/services/api';
import { departmentService } from '@/services/departmentService';
import { employeeService } from '@/services/employeeService';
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
import { Textarea } from '@/components/ui/textarea';
import {
  AssignedEmployeesList,
  ConfirmDialog,
  DataTable,
  FormSheet,
  IssueKeyChip,
  KpiStatCard,
  RowActionsMenu,
  StatusBadge,
} from '@/components/workbalance';

const ALL_VALUE = '__all__';
const NO_MANAGER_VALUE = '__none__';

function emptyDepartmentForm() {
  return {
    code: '',
    name: '',
    manager_id: '',
    description: '',
  };
}

export default function DepartmentsPage({ readOnly = false }) {
  const shouldReduceMotion = useReducedMotion();

  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [departments, setDepartments] = useState([]);
  const [allDepartments, setAllDepartments] = useState([]);
  const [activeEmployees, setActiveEmployees] = useState([]);

  // Filters
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [managerFilter, setManagerFilter] = useState('');

  // Detail Slide-Over Sheet State
  const [detailDepartment, setDetailDepartment] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  // Create/Edit Slide-Over Sheet State
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState(null);
  const [form, setForm] = useState(emptyDepartmentForm());
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Delete Confirmation Dialog State
  const [deletingDepartment, setDeletingDepartment] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAllData = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    const hasFilters = Boolean(debouncedSearch.trim() || managerFilter);

    try {
      const [filteredDepts, unfilteredDepts, empRes] = await Promise.all([
        departmentService.getDepartments({
          search: debouncedSearch.trim(),
          has_manager: managerFilter,
        }),
        hasFilters ? departmentService.getDepartments() : Promise.resolve(null),
        !readOnly
          ? employeeService.getEmployees({ status: 'active' })
          : Promise.resolve({ employees: [] }),
      ]);

      const deptList = filteredDepts || [];
      setDepartments(deptList);
      setAllDepartments(unfilteredDepts || deptList);
      setActiveEmployees(empRes?.employees || []);
      setHasLoaded(true);
    } catch (err) {
      if (!silent) {
        setErrorMsg(extractApiError(err, 'Gagal memuat data departemen organisasi.').message);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [debouncedSearch, managerFilter, readOnly]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }));

  const hasActiveFilters = useMemo(
    () => Boolean(search.trim() || managerFilter),
    [search, managerFilter]
  );

  const resetFilters = () => {
    setSearch('');
    setManagerFilter('');
  };

  const stats = useMemo(() => {
    const totalDepartments = allDepartments.length;
    const withManager = allDepartments.filter((dept) => Boolean(dept.manager_id)).length;
    const withoutManager = totalDepartments - withManager;
    const totalEmployees = allDepartments.reduce(
      (sum, dept) => sum + Number(dept.employees_count || 0),
      0
    );
    const avgEmployees =
      totalDepartments > 0 ? (totalEmployees / totalDepartments).toFixed(1) : '0.0';

    return {
      totalDepartments,
      withManager,
      withoutManager,
      totalEmployees,
      avgEmployees,
    };
  }, [allDepartments]);

  const managerOptions = useMemo(() => {
    if (!editingDepartment?.manager) {
      return activeEmployees;
    }

    const exists = activeEmployees.some((emp) => emp.id === editingDepartment.manager.id);
    if (exists) {
      return activeEmployees;
    }

    return [editingDepartment.manager, ...activeEmployees];
  }, [activeEmployees, editingDepartment]);

  const openDetailSheet = useCallback(async (dept) => {
    setDetailDepartment(dept);
    setDetailLoading(true);
    setDetailError('');
    try {
      const fullDetail = await departmentService.getDepartment(dept.id);
      if (fullDetail) {
        setDetailDepartment(fullDetail);
      }
    } catch (err) {
      setDetailError(
        extractApiError(err, 'Gagal memuat daftar pegawai pada departemen ini.').message
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openCreateSheet = useCallback(() => {
    setEditingDepartment(null);
    setForm(emptyDepartmentForm());
    setFormError('');
    setFieldErrors({});
    setSheetOpen(true);
  }, []);

  const openEditSheet = useCallback((dept) => {
    setEditingDepartment(dept);
    setForm({
      code: dept.code || '',
      name: dept.name || '',
      manager_id: dept.manager_id ? String(dept.manager_id) : '',
      description: dept.description || '',
    });
    setFormError('');
    setFieldErrors({});
    setSheetOpen(true);
  }, []);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const nextFieldErrors = {};
    const trimmedCode = form.code.trim();
    const trimmedName = form.name.trim();
    const trimmedDescription = form.description.trim();

    if (!trimmedCode) {
      nextFieldErrors.code = 'Kode departemen wajib diisi.';
    }
    if (!trimmedName) {
      nextFieldErrors.name = 'Nama departemen wajib diisi.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setFormError('Periksa kembali isian formulir yang ditandai.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    const payload = {
      code: trimmedCode,
      name: trimmedName,
      manager_id: form.manager_id ? Number(form.manager_id) : null,
      description: trimmedDescription || null,
    };

    try {
      if (editingDepartment) {
        const res = await departmentService.updateDepartment(editingDepartment.id, payload);
        toast.success(res.message || 'Data departemen berhasil diperbarui.');
      } else {
        const res = await departmentService.createDepartment(payload);
        toast.success(res.message || 'Data departemen berhasil ditambahkan.');
      }
      setSheetOpen(false);
      markWorkspaceMutated('departments');
      await loadAllData({ silent: true });
    } catch (err) {
      const apiErr = extractApiError(err, 'Gagal menyimpan data departemen.');
      setFormError(apiErr.message);
      setFieldErrors(apiErr.errors || {});
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDepartment) return;
    setDeleteLoading(true);

    try {
      const targetId = deletingDepartment.id;
      const res = await departmentService.deleteDepartment(targetId);
      toast.success(res.message || 'Data departemen berhasil dihapus.');
      setDeletingDepartment(null);
      setDetailDepartment((prev) => (prev?.id === targetId ? null : prev));
      markWorkspaceMutated('departments');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Departemen tidak dapat dihapus.').message);
      setDeletingDepartment(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const columns = useMemo(() => {
    const baseColumns = [
      {
        accessorKey: 'code',
        header: 'Kode',
        size: 96,
        minSize: 76,
        maxSize: 160,
        cell: ({ row }) => (
          <IssueKeyChip code={row.original.code} size="sm" title={row.original.code} />
        ),
      },
      {
        accessorKey: 'name',
        header: 'Nama Departemen',
        size: 220,
        minSize: 140,
        maxSize: 420,
        cell: ({ row }) => (
          <span
            className="block truncate text-sm font-medium text-foreground"
            title={row.original.name}
          >
            {row.original.name}
          </span>
        ),
      },
      {
        accessorFn: (row) => row.manager?.full_name || '',
        id: 'manager',
        header: 'Manajer',
        size: 210,
        minSize: 130,
        maxSize: 360,
        cell: ({ row }) => {
          const manager = row.original.manager;
          if (!manager) {
            return <span className="block truncate text-sm text-muted-foreground">-</span>;
          }
          return (
            <div className="flex min-w-0 items-center gap-2">
              <Avatar className="size-7 shrink-0 border border-border">
                <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                  {getInitials(manager.full_name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-col gap-0.5">
                <span
                  className="truncate text-sm text-foreground"
                  title={manager.full_name}
                >
                  {manager.full_name}
                </span>
                {manager.employee_code && (
                  <IssueKeyChip code={manager.employee_code} size="sm" className="w-fit" />
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => row.description || '',
        id: 'description',
        header: 'Deskripsi',
        size: 260,
        minSize: 140,
        maxSize: 520,
        cell: ({ row }) => {
          const desc = row.original.description;
          return (
            <span
              className="block truncate text-xs text-muted-foreground"
              title={desc || undefined}
            >
              {desc || '-'}
            </span>
          );
        },
      },
      {
        accessorFn: (row) => Number(row.employees_count || 0),
        id: 'employees_count',
        header: 'Pegawai',
        size: 130,
        minSize: 96,
        maxSize: 220,
        cell: ({ row }) => {
          const total = Number(row.original.employees_count || 0);
          const hasActiveCount = row.original.active_employees_count != null;
          const label = hasActiveCount
            ? `${Number(row.original.active_employees_count)} / ${total} aktif`
            : `${total}`;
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
        accessorFn: (row) => Number(row.tasks_count || 0),
        id: 'tasks_count',
        header: 'Tugas',
        size: 96,
        minSize: 76,
        maxSize: 180,
        cell: ({ row }) => {
          const count = Number(row.original.tasks_count || 0);
          return (
            <span
              className="block truncate text-sm text-foreground tabular-nums"
              title={`${count} tugas`}
            >
              {count}
            </span>
          );
        },
      },
      {
        accessorKey: 'created_at',
        header: 'Dibuat',
        size: 165,
        minSize: 130,
        maxSize: 240,
        cell: ({ row }) => {
          const formatted = formatDate(row.original.created_at);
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
          const dept = row.original;
          const inUse =
            Number(dept.employees_count || 0) > 0 || Number(dept.tasks_count || 0) > 0;
          return (
            <RowActionsMenu
              ariaLabel={`Aksi untuk ${dept.name}`}
              items={[
                {
                  key: 'edit',
                  label: 'Ubah',
                  icon: Edit3,
                  onSelect: () => openEditSheet(dept),
                },
                { type: 'separator' },
                {
                  key: 'delete',
                  label: 'Hapus',
                  icon: Trash2,
                  variant: 'destructive',
                  title: inUse
                    ? 'Masih memiliki relasi aktif (penghapusan ditolak sistem)'
                    : 'Hapus Departemen',
                  onSelect: () => setDeletingDepartment(dept),
                },
              ]}
            />
          );
        },
      });
    }

    return baseColumns;
  }, [readOnly, openEditSheet]);

  return (
    <AppShell
      title={readOnly ? 'Struktur Departemen' : 'Departemen'}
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
              label="Total Departemen"
              value={stats.totalDepartments}
              unit="unit"
              icon={Building2}
              hint="Unit organisasi"
            />

            <KpiStatCard
              label="Dengan Manajer"
              value={stats.withManager}
              unit={`/ ${stats.totalDepartments}`}
              icon={UserCheck}
              status={
                stats.totalDepartments > 0 && stats.withoutManager === 0 ? 'active' : 'pending'
              }
              statusLabel={
                stats.totalDepartments > 0 && stats.withoutManager === 0
                  ? 'Terisi penuh'
                  : `${stats.withoutManager} belum ada`
              }
            />

            <KpiStatCard
              label="Pegawai Terkelompok"
              value={stats.totalEmployees}
              unit="pegawai"
              icon={Users}
              hint="Seluruh departemen"
            />

            <KpiStatCard
              label="Rata-rata / Unit"
              value={stats.avgEmployees}
              unit="pegawai"
              icon={Building2}
              hint="Rasio per departemen"
            />
          </section>
        )}

        {/* Row 2: Department DataTable */}
        <DataTable
          title="Departemen"
          countLabel="departemen"
          columns={columns}
          data={departments}
          loading={loading}
          error={errorMsg}
          onRetry={loadAllData}
          searchable
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Cari kode, nama, atau manajer..."
          pageSize={10}
          onRowClick={openDetailSheet}
          emptyTitle={
            hasActiveFilters
              ? 'Tidak ada departemen yang sesuai filter'
              : 'Belum ada departemen'
          }
          emptyDescription={
            hasActiveFilters
              ? 'Coba ubah kata kunci pencarian atau setel ulang filter yang aktif.'
              : 'Tambahkan unit departemen untuk mengelompokkan pegawai dan analisis Decent Work Score.'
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
                  onClick={openCreateSheet}
                  className="h-8 rounded-[6px] px-3 text-xs"
                >
                  <Plus data-icon="inline-start" className="size-4" />
                  Tambah Departemen
                </Button>
              )}
            </div>
          }
          filterSlot={
            <div className="flex flex-wrap items-center gap-2">
              <Select
                name="filter_manager"
                value={managerFilter || ALL_VALUE}
                onValueChange={(val) => setManagerFilter(val === ALL_VALUE ? '' : val)}
              >
                <SelectTrigger
                  id="dept-filter-manager"
                  className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
                  aria-label="Filter Status Manajer"
                >
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                    <SelectItem value="with_manager">Memiliki Manajer</SelectItem>
                    <SelectItem value="without_manager">Belum Ada Manajer</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>

              <AnimatePresence initial={false}>
                {hasActiveFilters && (
                  <motion.div
                    key="dept-reset-filter"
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
                onClick={openCreateSheet}
                className="h-8 rounded-[6px] px-3 text-xs"
              >
                <Plus data-icon="inline-start" className="size-4" />
                Tambah Departemen
              </Button>
            ) : undefined
          }
        />
      </div>

      {/* Detail Department Slide-Over FormSheet */}
      <FormSheet
        open={Boolean(detailDepartment)}
        onOpenChange={(open) => {
          if (!open) setDetailDepartment(null);
        }}
        title="Detail Departemen"
        description={detailDepartment ? `Ringkasan struktur unit ${detailDepartment.name}.` : undefined}
        headerBadge={
          detailDepartment && (
            <>
              <IssueKeyChip code={detailDepartment.code} />
              <StatusBadge
                tone={detailDepartment.manager ? 'success' : 'warning'}
                label={detailDepartment.manager ? 'Memiliki Manajer' : 'Belum Ada Manajer'}
              />
            </>
          )
        }
        metaTitle="Ringkasan Departemen"
        metaPanel={
          detailDepartment && (
            <dl className="flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Kode Departemen</dt>
                <dd>
                  <IssueKeyChip code={detailDepartment.code} size="sm" />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Manajer</dt>
                <dd className="flex items-center gap-1.5 text-right font-medium text-foreground">
                  {detailDepartment.manager ? (
                    <>
                      {detailDepartment.manager.employee_code && (
                        <IssueKeyChip code={detailDepartment.manager.employee_code} size="sm" />
                      )}
                      <span>{detailDepartment.manager.full_name}</span>
                    </>
                  ) : (
                    <StatusBadge tone="warning" label="Belum Ditentukan" />
                  )}
                </dd>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Jumlah Pegawai</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {Number(detailDepartment.employees_count || 0)} pegawai
                  {detailDepartment.active_employees_count != null
                    ? ` (${Number(detailDepartment.active_employees_count)} aktif)`
                    : ''}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Jumlah Tugas</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {Number(detailDepartment.tasks_count || 0)} tugas
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Dibuat Pada</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {formatDate(detailDepartment.created_at)}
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
              onClick={() => setDetailDepartment(null)}
            >
              Tutup
            </Button>
            {!readOnly && detailDepartment && (
              <Button
                type="button"
                variant="default"
                onClick={() => {
                  const target = detailDepartment;
                  setDetailDepartment(null);
                  openEditSheet(target);
                }}
              >
                <Edit3 data-icon="inline-start" className="size-4" />
                Ubah Departemen
              </Button>
            )}
          </>
        }
      >
        {detailDepartment && (
          <div className="flex flex-col gap-5">
            <h4 className="font-heading text-base font-bold tracking-[-0.02em] text-foreground">
              {detailDepartment.name}
            </h4>

            <div className="flex flex-col gap-2">
              <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Deskripsi Unit / Fungsi
              </h5>
              <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed text-muted-foreground">
                {detailDepartment.description || 'Belum ada deskripsi departemen.'}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Manajer Departemen
              </h5>
              {detailDepartment.manager ? (
                <div className="flex items-center gap-3 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] px-3.5 py-3">
                  <Avatar className="size-9 shrink-0 border border-border">
                    <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                      {getInitials(detailDepartment.manager.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="truncate text-sm font-medium text-foreground">
                      {detailDepartment.manager.full_name}
                    </span>
                    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      {detailDepartment.manager.employee_code && (
                        <IssueKeyChip code={detailDepartment.manager.employee_code} size="sm" />
                      )}
                      {detailDepartment.manager.position?.title && (
                        <span>{detailDepartment.manager.position.title}</span>
                      )}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3">
                  <StatusBadge tone="warning" label="Belum Ditentukan" />
                </div>
              )}
            </div>

            <Separator />

            <div className="flex flex-col gap-1.5">
              <h5 className="text-xs font-semibold text-foreground">Deskripsi Unit / Fungsi</h5>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {detailDepartment.description || 'Belum ada deskripsi departemen.'}
              </p>
            </div>

            <Separator />

            <AssignedEmployeesList
              title="Pegawai Pada Departemen Ini"
              employees={detailDepartment.employees}
              loading={detailLoading}
              error={detailError}
              onRetry={() => openDetailSheet(detailDepartment)}
              emptyText="Belum ada pegawai yang terdaftar di departemen ini."
              getSecondaryText={(emp) => emp.position?.title || ''}
            />
          </div>
        )}
      </FormSheet>

      {/* Create / Edit Department Slide-Over FormSheet */}
      <FormSheet
        open={sheetOpen}
        onOpenChange={(open) => {
          if (!submitting) setSheetOpen(open);
        }}
        title={editingDepartment ? 'Ubah Departemen' : 'Tambah Departemen'}
        description={
          editingDepartment
            ? `Perbarui informasi kode, manajer, atau deskripsi untuk ${editingDepartment.name}.`
            : 'Tambahkan unit departemen baru ke struktur organisasi.'
        }
        headerBadge={
          editingDepartment ? <IssueKeyChip code={editingDepartment.code} /> : undefined
        }
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSheetOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="default"
              form="department-form"
              disabled={submitting}
            >
              {submitting && <Spinner data-icon="inline-start" />}
              {submitting
                ? 'Menyimpan...'
                : editingDepartment
                  ? 'Simpan Perubahan'
                  : 'Simpan Departemen'}
            </Button>
          </>
        }
      >
        <form id="department-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
          <AnimatePresence initial={false}>
            {formError && (
              <motion.div
                key="department-form-error"
                role="alert"
                initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="flex items-start gap-2 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{formError}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="dept-code" className="text-xs font-semibold">
                Kode Departemen <span className="text-danger">*</span>
              </Label>
              <Input
                id="dept-code"
                name="code"
                type="text"
                required
                maxLength={30}
                value={form.code}
                onChange={(e) => updateField('code', e.target.value)}
                placeholder="FIN"
                aria-invalid={Boolean(fieldErrors.code)}
                aria-describedby={fieldErrors.code ? 'dept-code-error' : undefined}
                className="h-9 rounded-[6px] tabular-nums"
              />
              {fieldErrors.code && (
                <p id="dept-code-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.code}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="dept-name" className="text-xs font-semibold">
                Nama Departemen <span className="text-danger">*</span>
              </Label>
              <Input
                id="dept-name"
                name="name"
                type="text"
                required
                maxLength={150}
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="Keuangan & Akuntansi"
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? 'dept-name-error' : undefined}
                className="h-9 rounded-[6px]"
              />
              {fieldErrors.name && (
                <p id="dept-name-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.name}
                </p>
              )}
            </div>
          </div>

          <Separator />

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="dept-manager" className="text-xs font-semibold">
                Manajer Departemen (Opsional)
              </Label>
              <Select
                name="manager_id"
                value={form.manager_id || NO_MANAGER_VALUE}
                onValueChange={(val) =>
                  updateField('manager_id', val === NO_MANAGER_VALUE ? '' : val)
                }
              >
                <SelectTrigger
                  id="dept-manager"
                  aria-invalid={Boolean(fieldErrors.manager_id)}
                  aria-describedby={fieldErrors.manager_id ? 'dept-manager-error' : undefined}
                  className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                >
                  <SelectValue placeholder="Belum Ditentukan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={NO_MANAGER_VALUE}>Belum Ditentukan</SelectItem>
                    {managerOptions.map((emp) => (
                      <SelectItem key={emp.id} value={String(emp.id)}>
                        {emp.full_name} ({emp.employee_code})
                        {emp.position?.title ? ` · ${emp.position.title}` : ''}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {fieldErrors.manager_id && (
                <p id="dept-manager-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.manager_id}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="dept-description" className="text-xs font-semibold">
                Deskripsi Unit / Fungsi (Opsional)
              </Label>
              <Textarea
                id="dept-description"
                name="description"
                rows={3}
                maxLength={1000}
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
                placeholder="Ringkasan ruang lingkup tanggung jawab departemen..."
                aria-invalid={Boolean(fieldErrors.description)}
                aria-describedby={fieldErrors.description ? 'dept-description-error' : undefined}
                className="rounded-[6px]"
              />
              {fieldErrors.description && (
                <p id="dept-description-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.description}
                </p>
              )}
            </div>
          </div>
        </form>
      </FormSheet>

      {/* Delete Department ConfirmDialog */}
      <ConfirmDialog
        open={Boolean(deletingDepartment)}
        onOpenChange={(open) => {
          if (!open && !deleteLoading) setDeletingDepartment(null);
        }}
        title="Hapus Departemen?"
        description={
          deletingDepartment ? (
            <>
              Anda akan menghapus departemen{' '}
              <span className="font-semibold text-foreground">{deletingDepartment.name}</span> (
              <span className="font-mono font-normal tabular-nums">{deletingDepartment.code}</span>
              ).
              {(Number(deletingDepartment.employees_count || 0) > 0 ||
                Number(deletingDepartment.tasks_count || 0) > 0) && (
                <span className="mt-2.5 block rounded-[6px] border border-warning-border bg-warning-subtle px-3.5 py-2.5 text-xs text-warning tabular-nums">
                  Perhatian: Departemen ini masih memiliki{' '}
                  {deletingDepartment.employees_count || 0} pegawai dan{' '}
                  {deletingDepartment.tasks_count || 0} tugas terkait. Sistem akan menolak
                  penghapusan untuk menjaga integritas data.
                </span>
              )}
            </>
          ) : undefined
        }
        confirmLabel="Hapus"
        variant="destructive"
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
}
