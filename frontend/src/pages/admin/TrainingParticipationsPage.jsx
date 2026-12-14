import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  Calendar,
  Edit3,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { formatDate, toApiDate, toISODateLocal } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { extractApiError } from '@/services/api';
import { departmentService } from '@/services/departmentService';
import { employeeService } from '@/services/employeeService';
import { trainingParticipationService } from '@/services/trainingParticipationService';
import { trainingService } from '@/services/trainingService';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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

const PARTICIPATION_STATUS_META = {
  enrolled: { status: 'enrolled', tone: 'info', label: 'Terdaftar' },
  completed: { status: 'completed', tone: 'success', label: 'Lulus' },
  dropped: { status: 'cancelled', tone: 'danger', label: 'Batal / Mundur' },
};

function getParticipationStatusMeta(status) {
  return PARTICIPATION_STATUS_META[status] || PARTICIPATION_STATUS_META.enrolled;
}

function emptyParticipationForm(trainings = [], employees = []) {
  return {
    training_id: trainings[0]?.id ? String(trainings[0].id) : '',
    employee_id: employees[0]?.id ? String(employees[0].id) : '',
    status: 'enrolled',
    completion_date: toISODateLocal(),
  };
}

function EmployeeDetailIdentity({ employee }) {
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
          <IssueKeyChip code={emp.employee_code} size="sm" className="w-fit" />
        ) : (
          <span className="text-xs text-muted-foreground">-</span>
        )}
      </div>
    </div>
  );
}

export default function TrainingParticipationsPage({ readOnly = false }) {
  const prefersReducedMotion = useReducedMotion();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [participations, setParticipations] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    enrolled: 0,
    completed: 0,
    dropped: 0,
    trained_employees_count: 0,
    training_coverage_rate: 0,
  });

  const [trainings, setTrainings] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [trainingFilter, setTrainingFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  // Detail Sheet State
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedParticipation, setSelectedParticipation] = useState(null);

  // Create / Edit Sheet State
  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [editingParticipation, setEditingParticipation] = useState(null);
  const [form, setForm] = useState(() => emptyParticipationForm([], []));
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Delete Dialog State
  const [deletingParticipation, setDeletingParticipation] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAllData = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    try {
      const [partRes, trainingsRes, empRes, deptRes] = await Promise.all([
        trainingParticipationService.getTrainingParticipations({
          search: search.trim(),
          status: statusFilter,
          training_id: !readOnly ? trainingFilter : '',
          department_id: !readOnly ? departmentFilter : '',
        }),
        !readOnly ? trainingService.getTrainings() : Promise.resolve(null),
        !readOnly ? employeeService.getEmployees({ status: 'active' }) : Promise.resolve(null),
        !readOnly ? departmentService.getDepartments() : Promise.resolve(null),
      ]);

      setParticipations(partRes?.participations || []);
      setSummary(
        partRes?.summary || {
          total: 0,
          enrolled: 0,
          completed: 0,
          dropped: 0,
          trained_employees_count: 0,
          training_coverage_rate: 0,
        }
      );

      if (!readOnly) {
        setTrainings(trainingsRes?.trainings || []);
        setEmployees(empRes?.employees || []);
        setDepartments(deptRes || []);
      }
    } catch (err) {
      if (!silent) {
        setErrorMsg(
          extractApiError(err, 'Gagal memuat data keikutsertaan pelatihan.').message
        );
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [search, statusFilter, trainingFilter, departmentFilter, readOnly]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }));

  const hasActiveFilters = useMemo(
    () => Boolean(search.trim() || statusFilter || trainingFilter || departmentFilter),
    [search, statusFilter, trainingFilter, departmentFilter]
  );

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setTrainingFilter('');
    setDepartmentFilter('');
  };

  const trainingOptions = useMemo(() => {
    if (
      editingParticipation?.training &&
      !trainings.some((t) => String(t.id) === String(editingParticipation.training_id))
    ) {
      return [editingParticipation.training, ...trainings];
    }
    return trainings;
  }, [trainings, editingParticipation]);

  const employeeOptions = useMemo(() => {
    if (
      editingParticipation?.employee &&
      !employees.some((e) => String(e.id) === String(editingParticipation.employee_id))
    ) {
      return [editingParticipation.employee, ...employees];
    }
    return employees;
  }, [employees, editingParticipation]);

  // Detail Handler
  const openDetailSheet = useCallback(async (item) => {
    setSelectedParticipation(item);
    setDetailSheetOpen(true);
    setDetailLoading(true);

    try {
      const detail = await trainingParticipationService.getTrainingParticipation(item.id);
      setSelectedParticipation(detail);
    } catch (err) {
      toast.error(
        extractApiError(err, 'Gagal memuat detail keikutsertaan pelatihan.').message
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // Create / Edit Handlers
  const openCreateSheet = useCallback(() => {
    setEditingParticipation(null);
    setForm(emptyParticipationForm(trainings, employees));
    setFormError('');
    setFormSheetOpen(true);
  }, [trainings, employees]);

  const openEditSheet = useCallback((item) => {
    setEditingParticipation(item);
    setForm({
      training_id: String(item.training_id || ''),
      employee_id: String(item.employee_id || ''),
      status: item.status || 'enrolled',
      completion_date: item.completion_date
        ? toApiDate(item.completion_date)
        : toISODateLocal(),
    });
    setFormError('');
    setFormSheetOpen(true);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.training_id) {
      setFormError('Program pelatihan wajib dipilih.');
      return;
    }
    if (!form.employee_id) {
      setFormError('Pegawai peserta wajib dipilih.');
      return;
    }

    const normalizedCompletionDate =
      form.status === 'completed' ? toApiDate(form.completion_date) : null;

    if (form.status === 'completed' && !normalizedCompletionDate) {
      setFormError('Tanggal kelulusan wajib diisi untuk peserta yang lulus.');
      return;
    }

    setSubmitting(true);

    const payload = {
      training_id: Number(form.training_id),
      employee_id: Number(form.employee_id),
      status: form.status,
      completion_date: normalizedCompletionDate,
    };

    try {
      if (editingParticipation) {
        const res = await trainingParticipationService.updateTrainingParticipation(
          editingParticipation.id,
          payload
        );
        toast.success(
          res.message || 'Status keikutsertaan pelatihan berhasil diperbarui.'
        );
      } else {
        const res = await trainingParticipationService.createTrainingParticipation(payload);
        toast.success(
          res.message || 'Pegawai berhasil didaftarkan ke program pelatihan.'
        );
      }
      setFormSheetOpen(false);
      markWorkspaceMutated('training-participations');
      await loadAllData({ silent: true });
    } catch (err) {
      setFormError(
        extractApiError(err, 'Gagal menyimpan data keikutsertaan pelatihan.').message
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Handler
  const handleConfirmDelete = async () => {
    if (!deletingParticipation) return;
    setDeleteLoading(true);

    try {
      const res = await trainingParticipationService.deleteTrainingParticipation(
        deletingParticipation.id
      );
      toast.success(res.message || 'Data keikutsertaan pelatihan berhasil dihapus.');
      setDeletingParticipation(null);
      markWorkspaceMutated('training-participations');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(
        extractApiError(err, 'Data keikutsertaan pelatihan tidak dapat dihapus.').message
      );
      setDeletingParticipation(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const coverageRate = Number(summary.training_coverage_rate || 0);

  const columns = useMemo(() => {
    const cols = [];

    if (!readOnly) {
      cols.push(
        {
          accessorFn: (row) => row.employee?.full_name || '-',
          id: 'employee',
          header: 'Pegawai',
          size: 215,
          minSize: 145,
          maxSize: 360,
          cell: ({ row }) => {
            const emp = row.original.employee || {};
            const name = emp.full_name || '-';
            const code = emp.employee_code;
            return (
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar className="size-7 shrink-0 border border-border">
                  <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                    {getInitials(name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span
                    className="truncate text-xs font-medium text-foreground"
                    title={name}
                  >
                    {name}
                  </span>
                  {code ? (
                    <IssueKeyChip code={code} size="sm" title={code} className="w-fit" />
                  ) : (
                    <span className="text-xs text-muted-foreground">-</span>
                  )}
                </div>
              </div>
            );
          },
        },
        {
          accessorFn: (row) => row.employee?.department?.name || '-',
          id: 'department',
          header: 'Departemen',
          size: 165,
          minSize: 110,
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
        accessorFn: (row) => row.training?.title || '-',
        id: 'training',
        header: 'Program Pelatihan',
        size: 255,
        minSize: 150,
        maxSize: 440,
        cell: ({ row }) => {
          const title = row.original.training?.title || '-';
          return (
            <div className="flex min-w-0 items-center gap-2" title={title}>
              <IssueKeyChip prefix="PRT" id={row.original.id} size="sm" />
              <span className="min-w-0 truncate text-xs font-medium text-foreground">
                {title}
              </span>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => row.training?.category || '-',
        id: 'category',
        header: 'Kategori',
        size: 175,
        minSize: 120,
        maxSize: 320,
        cell: ({ row }) => {
          const category = row.original.training?.category || '-';
          return (
            <span className="block truncate text-xs text-foreground" title={category}>
              {category}
            </span>
          );
        },
      },
      {
        accessorFn: (row) => row.training?.provider || '-',
        id: 'provider',
        header: 'Penyelenggara',
        size: 190,
        minSize: 125,
        maxSize: 340,
        cell: ({ row }) => {
          const provider = row.original.training?.provider || '-';
          return (
            <span
              className="block truncate text-xs text-muted-foreground"
              title={provider}
            >
              {provider}
            </span>
          );
        },
      },
      {
        accessorFn: (row) => Number(row.training?.duration_hours ?? 0),
        id: 'duration_hours',
        header: 'Durasi',
        size: 105,
        minSize: 84,
        maxSize: 160,
        cell: ({ row }) => {
          const raw = row.original.training?.duration_hours;
          const hours = Number(raw);
          const hasHours = raw !== null && raw !== undefined && Number.isFinite(hours);
          const formatted = hasHours
            ? `${hours % 1 === 0 ? hours : hours.toFixed(1)} jam`
            : '-';
          return (
            <span
              className="block truncate text-xs font-medium text-foreground tabular-nums"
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
        size: 130,
        minSize: 102,
        maxSize: 200,
        cell: ({ row }) => {
          const meta = getParticipationStatusMeta(row.original.status);
          return (
            <div className="whitespace-nowrap">
              <StatusBadge status={meta.status} tone={meta.tone} label={meta.label} />
            </div>
          );
        },
      },
      {
        accessorFn: (row) => toApiDate(row.completion_date) || '',
        id: 'completion_date',
        header: 'Tanggal Lulus',
        size: 165,
        minSize: 130,
        maxSize: 240,
        cell: ({ row }) => {
          const formatted = formatDate(row.original.completion_date);
          return (
            <span
              className="block truncate text-xs text-muted-foreground tabular-nums"
              title={formatted}
            >
              {formatted}
            </span>
          );
        },
      }
    );

    if (!readOnly) {
      cols.push({
        id: 'actions',
        header: () => <span className="sr-only">Aksi</span>,
        enableSorting: false,
        enableResizing: false,
        size: 64,
        minSize: 56,
        maxSize: 72,
        cell: ({ row }) => {
          const item = row.original;
          const isCompleted = item.status === 'completed';

          return (
            <RowActionsMenu
              ariaLabel="Aksi partisipasi pelatihan"
              items={[
                {
                  key: 'edit',
                  label: 'Ubah',
                  icon: Edit3,
                  onSelect: () => openEditSheet(item),
                },
                {
                  key: 'delete',
                  label: 'Hapus',
                  icon: Trash2,
                  variant: 'destructive',
                  title: isCompleted
                    ? 'Peserta sudah lulus (riwayat kelulusan dilindungi)'
                    : 'Hapus pendaftaran',
                  onSelect: () => setDeletingParticipation(item),
                },
              ]}
            />
          );
        },
      });
    }

    return cols;
  }, [readOnly, openEditSheet]);

  const selectedStatusMeta = selectedParticipation
    ? getParticipationStatusMeta(selectedParticipation.status)
    : null;

  const detailNotes =
    selectedParticipation?.notes || selectedParticipation?.training?.description || '';

  return (
    <AppShell
      title={readOnly ? 'Pelatihan Saya' : 'Partisipasi Pelatihan'}
      breadcrumb={readOnly ? 'Ruang Kerja' : 'Kesejahteraan'}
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
              label="Total Partisipasi"
              value={summary.total ?? 0}
              unit="pendaftaran"
              hint="Seluruh program"
            />

            <KpiStatCard
              label="Sedang Berlangsung"
              value={summary.enrolled ?? 0}
              unit="peserta"
              status="enrolled"
              statusLabel="Terdaftar"
            />

            <KpiStatCard
              label="Lulus Pelatihan"
              value={summary.completed ?? 0}
              unit="lulus"
              status="completed"
              statusLabel="Lulus"
            />

            <KpiStatCard
              label={readOnly ? 'Tingkat Kelulusan' : 'Cakupan Terlatih'}
              value={`${coverageRate.toFixed(1)}%`}
              statusTone={coverageRate >= 75 ? 'success' : 'warning'}
              statusLabel={
                readOnly
                  ? `${summary.completed ?? 0} program lulus`
                  : `${summary.trained_employees_count ?? 0} pegawai terlatih`
              }
            />
          </section>
        )}

        {/* Row 2: Participations DataTable */}
        <DataTable
          title="Riwayat Partisipasi"
          countLabel="peserta"
          columns={columns}
          data={participations}
          loading={loading}
          error={errorMsg}
          onRetry={loadAllData}
          searchable
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Cari nama, kode, atau pelatihan..."
          pageSize={10}
          onRowClick={(row) => openDetailSheet(row)}
          emptyTitle={
            hasActiveFilters
              ? 'Tidak ada data sesuai filter'
              : 'Belum ada pendaftaran pelatihan'
          }
          emptyDescription={
            hasActiveFilters
              ? 'Ubah kata kunci pencarian atau setel ulang filter untuk melihat data peserta pelatihan.'
              : readOnly
                ? 'Anda belum terdaftar pada program pelatihan mana pun saat ini.'
                : 'Daftarkan pegawai ke program pelatihan untuk memantau perkembangan dan kelulusan kompetensi.'
          }
          emptyAction={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {hasActiveFilters && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-[6px] text-xs"
                  onClick={resetFilters}
                >
                  <RotateCcw className="size-4" data-icon="inline-start" />
                  Reset Filter
                </Button>
              )}
              {!readOnly && (
                <Button
                  variant="default"
                  size="sm"
                  className="h-8 rounded-[6px] px-3 text-xs"
                  onClick={openCreateSheet}
                >
                  <Plus className="size-4" data-icon="inline-start" />
                  Daftarkan Peserta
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
                  id="tp-filter-status"
                  aria-label="Filter Status Partisipasi"
                  className="h-8 w-40 rounded-[6px] text-xs data-[size=default]:h-8"
                >
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                    <SelectItem value="enrolled">Terdaftar</SelectItem>
                    <SelectItem value="completed">Lulus</SelectItem>
                    <SelectItem value="dropped">Batal / Mundur</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>

              {!readOnly && (
                <>
                  <Select
                    name="filter_training_id"
                    value={trainingFilter || ALL_VALUE}
                    onValueChange={(val) =>
                      setTrainingFilter(val === ALL_VALUE ? '' : val)
                    }
                  >
                    <SelectTrigger
                      id="tp-filter-training"
                      aria-label="Filter Program Pelatihan"
                      className="h-8 w-48 rounded-[6px] text-xs data-[size=default]:h-8"
                    >
                      <SelectValue placeholder="Semua Pelatihan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={ALL_VALUE}>Semua Pelatihan</SelectItem>
                        {trainings.map((t) => (
                          <SelectItem key={t.id} value={String(t.id)}>
                            {t.title}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>

                  <Select
                    name="filter_department_id"
                    value={departmentFilter || ALL_VALUE}
                    onValueChange={(val) =>
                      setDepartmentFilter(val === ALL_VALUE ? '' : val)
                    }
                  >
                    <SelectTrigger
                      id="tp-filter-department"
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
                </>
              )}

              <AnimatePresence initial={false}>
                {hasActiveFilters && (
                  <motion.div
                    key="tp-reset-filters"
                    initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 rounded-[6px] text-xs"
                      onClick={resetFilters}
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
            !readOnly ? (
              <Button
                variant="default"
                size="sm"
                className="h-8 rounded-[6px] px-3 text-xs"
                onClick={openCreateSheet}
              >
                <Plus className="size-4" data-icon="inline-start" />
                Daftarkan Peserta
              </Button>
            ) : undefined
          }
        />
      </div>

      {/* Sheet 1: Detail Keikutsertaan */}
      <FormSheet
        open={detailSheetOpen && Boolean(selectedParticipation)}
        onOpenChange={setDetailSheetOpen}
        title="Detail Partisipasi Pelatihan"
        description={selectedParticipation?.training?.title || undefined}
        headerBadge={
          selectedParticipation && (
            <>
              <IssueKeyChip prefix="PRT" id={selectedParticipation.id} />
              {selectedStatusMeta && (
                <StatusBadge
                  status={selectedStatusMeta.status}
                  tone={selectedStatusMeta.tone}
                  label={selectedStatusMeta.label}
                />
              )}
            </>
          )
        }
        metaTitle="Detail Partisipasi"
        metaPanel={
          selectedParticipation && (
            <dl className="flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Pegawai</dt>
                <dd className="flex items-center gap-1.5 text-right font-medium text-foreground">
                  {selectedParticipation.employee?.employee_code && (
                    <IssueKeyChip
                      code={selectedParticipation.employee.employee_code}
                      size="sm"
                    />
                  )}
                  <span>{selectedParticipation.employee?.full_name || '-'}</span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Departemen</dt>
                <dd className="flex items-center gap-1.5 text-right font-medium text-foreground">
                  {selectedParticipation.employee?.department?.code && (
                    <IssueKeyChip
                      code={selectedParticipation.employee.department.code}
                      size="sm"
                    />
                  )}
                  <span>{selectedParticipation.employee?.department?.name || '-'}</span>
                </dd>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Kategori</dt>
                <dd className="text-right font-medium text-foreground">
                  <Badge variant="secondary" className="text-xs font-normal">
                    {selectedParticipation.training?.category || '-'}
                  </Badge>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Penyelenggara</dt>
                <dd className="text-right font-medium text-foreground">
                  {selectedParticipation.training?.provider || '-'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Durasi</dt>
                <dd className="font-mono font-semibold text-foreground tabular-nums">
                  {Number(selectedParticipation.training?.duration_hours || 0).toFixed(1)} jam
                </dd>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  {selectedStatusMeta && (
                    <StatusBadge
                      status={selectedStatusMeta.status}
                      tone={selectedStatusMeta.tone}
                      label={selectedStatusMeta.label}
                    />
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Tanggal Lulus</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {selectedParticipation.completion_date
                    ? formatDate(selectedParticipation.completion_date)
                    : 'Belum selesai'}
                </dd>
              </div>
            </dl>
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
            {!readOnly && selectedParticipation && (
              <Button
                variant="default"
                onClick={() => {
                  const target = selectedParticipation;
                  setDetailSheetOpen(false);
                  openEditSheet(target);
                }}
              >
                <Edit3 className="size-4" data-icon="inline-start" />
                Ubah Status
              </Button>
            )}
          </>
        }
      >
        {selectedParticipation && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5">
              <h4 className="font-heading text-base font-bold tracking-[-0.02em] text-foreground">
                {selectedParticipation.training?.title || '-'}
              </h4>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="size-3.5 shrink-0" />
                  <span>
                    {formatDate(selectedParticipation.training?.start_date)} s.d.{' '}
                    {formatDate(selectedParticipation.training?.end_date)}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Identitas Peserta
              </h5>
              <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5">
                <EmployeeDetailIdentity employee={selectedParticipation.employee} />
                {selectedParticipation.employee?.position?.title && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Jabatan: {selectedParticipation.employee.position.title}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Catatan &amp; Deskripsi Program
              </h5>
              <p
                className={
                  detailNotes
                    ? 'rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed whitespace-pre-wrap text-foreground'
                    : 'rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed text-muted-foreground'
                }
              >
                {detailNotes || 'Tidak ada catatan tambahan.'}
              </p>
            </div>
          </div>
        )}
      </FormSheet>

      {/* Sheet 2: Tambah / Ubah Keikutsertaan */}
      <FormSheet
        open={formSheetOpen}
        onOpenChange={setFormSheetOpen}
        title={
          editingParticipation
            ? 'Ubah Status Partisipasi'
            : 'Daftarkan Peserta Pelatihan'
        }
        description="Pilih program pelatihan, pegawai peserta, serta status kelulusan kompetensi."
        headerBadge={
          editingParticipation ? (
            <IssueKeyChip prefix="PRT" id={editingParticipation.id} />
          ) : undefined
        }
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormSheetOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="default"
              form="training-participation-form"
              disabled={submitting}
            >
              {submitting && <Spinner data-icon="inline-start" />}
              {submitting
                ? 'Menyimpan...'
                : editingParticipation
                  ? 'Simpan Perubahan'
                  : 'Daftarkan Peserta'}
            </Button>
          </>
        }
      >
        <form
          id="training-participation-form"
          onSubmit={handleSubmit}
          className="flex flex-col gap-5"
        >
          <AnimatePresence initial={false}>
            {formError && (
              <motion.div
                key="tp-form-error"
                role="alert"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                className="flex items-start gap-2.5 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{formError}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tp-training-id" className="text-xs font-semibold">
              Program Pelatihan <span className="text-danger">*</span>
            </Label>
            <Select
              name="training_id"
              value={form.training_id || undefined}
              onValueChange={(val) => setForm((prev) => ({ ...prev, training_id: val }))}
            >
              <SelectTrigger
                id="tp-training-id"
                className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
              >
                <SelectValue placeholder="Pilih Program Pelatihan" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {trainingOptions.map((t) => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.title} ({Number(t.duration_hours || 0).toFixed(1)}j)
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tp-employee-id" className="text-xs font-semibold">
              Pegawai Peserta <span className="text-danger">*</span>
            </Label>
            <Select
              name="employee_id"
              value={form.employee_id || undefined}
              onValueChange={(val) => setForm((prev) => ({ ...prev, employee_id: val }))}
            >
              <SelectTrigger
                id="tp-employee-id"
                className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
              >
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tp-status" className="text-xs font-semibold">
                Status Keikutsertaan <span className="text-danger">*</span>
              </Label>
              <Select
                name="status"
                value={form.status}
                onValueChange={(val) => setForm((prev) => ({ ...prev, status: val }))}
              >
                <SelectTrigger
                  id="tp-status"
                  className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                >
                  <SelectValue placeholder="Pilih Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="enrolled">Terdaftar (Enrolled)</SelectItem>
                    <SelectItem value="completed">Lulus (Completed)</SelectItem>
                    <SelectItem value="dropped">Batal / Mundur (Dropped)</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            {form.status === 'completed' && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="tp-completion-date" className="text-xs font-semibold">
                  Tanggal Kelulusan <span className="text-danger">*</span>
                </Label>
                <DatePicker
                  id="tp-completion-date"
                  ariaLabel="Tanggal Kelulusan"
                  value={form.completion_date}
                  onChange={(val) =>
                    setForm((prev) => ({ ...prev, completion_date: val }))
                  }
                  className="h-9 rounded-[6px]"
                />
              </div>
            )}
          </div>
        </form>
      </FormSheet>

      {/* Dialog Konfirmasi Hapus */}
      <ConfirmDialog
        open={Boolean(deletingParticipation)}
        onOpenChange={(open) => {
          if (!open) setDeletingParticipation(null);
        }}
        title="Hapus Data Partisipasi?"
        description={
          deletingParticipation ? (
            <>
              Pendaftaran{' '}
              <span className="font-semibold text-foreground">
                {deletingParticipation.employee?.full_name}
              </span>{' '}
              pada pelatihan{' '}
              <span className="font-semibold text-foreground">
                {deletingParticipation.training?.title}
              </span>{' '}
              akan dihapus.
              {deletingParticipation.status === 'completed' && (
                <span className="mt-2 block text-xs text-danger">
                  Perhatian: Peserta sudah berstatus Lulus (Completed). Penghapusan akan
                  ditolak sistem untuk menjaga riwayat kompetensi pegawai.
                </span>
              )}
            </>
          ) : undefined
        }
        confirmLabel={deleteLoading ? 'Memproses...' : 'Hapus'}
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
}
