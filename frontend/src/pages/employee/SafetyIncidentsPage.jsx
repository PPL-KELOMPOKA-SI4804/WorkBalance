import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  Calendar,
  Edit3,
  MapPin,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { formatDate, formatDateTime, toApiDate, toISODateLocal } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { extractApiError } from '@/services/api';
import { safetyIncidentService } from '@/services/safetyIncidentService';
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
const AUTO_DEPARTMENT_VALUE = '__auto__';

const SEVERITY_META = {
  minor: {
    status: 'minor',
    label: 'Ringan',
    detailText: 'Insiden ringan tanpa cedera serius; memerlukan pencegahan rutin',
  },
  moderate: {
    status: 'moderate',
    label: 'Sedang',
    detailText: 'Berpotensi mengganggu operasional K3; perlu pemeriksaan teknis',
  },
  severe: {
    status: 'severe',
    label: 'Berat',
    detailText: 'Risiko keselamatan tinggi; berpengaruh pada skor K3 & wajib mitigasi segera',
  },
};

const INCIDENT_STATUS_META = {
  reported: {
    status: 'reported',
    label: 'Dilaporkan',
    detailText: 'Laporan diterima dan menunggu verifikasi investigasi K3',
  },
  investigating: {
    status: 'investigating',
    label: 'Investigasi',
    detailText: 'Sedang dalam penelusuran akar penyebab dan langkah mitigasi',
  },
  resolved: {
    status: 'resolved',
    label: 'Selesai',
    detailText: 'Tindakan pengendalian risiko telah dilaksanakan dan selesai',
  },
};

function getSeverityMeta(severity) {
  return SEVERITY_META[severity] || SEVERITY_META.minor;
}

function getIncidentStatusMeta(status) {
  return INCIDENT_STATUS_META[status] || INCIDENT_STATUS_META.reported;
}

function emptyIncidentForm(defaultDepartmentId = '') {
  return {
    incident_date: toISODateLocal(),
    location: '',
    severity: 'minor',
    department_id: defaultDepartmentId ? String(defaultDepartmentId) : '',
    description: '',
  };
}

function ReporterDetailIdentity({ reporter }) {
  const rep = reporter || {};

  return (
    <div className="flex items-center gap-2.5">
      <Avatar className="size-8 border border-border">
        <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
          {getInitials(rep.full_name)}
        </AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-sm font-medium text-foreground">
          {rep.full_name || '-'}
        </span>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {rep.employee_code ? (
            <IssueKeyChip code={rep.employee_code} size="sm" />
          ) : (
            <span className="font-mono font-normal">-</span>
          )}
          {rep.position?.title ? (
            <span className="truncate">· {rep.position.title}</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function DepartmentDetailIdentity({ department }) {
  if (!department) {
    return <span className="text-sm text-muted-foreground">-</span>;
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {department.code && <IssueKeyChip code={department.code} size="sm" />}
      <span className="text-sm font-medium text-foreground">{department.name}</span>
    </div>
  );
}

export default function SafetyIncidentsPage() {
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const isEmployee = user?.role === 'employee';
  const canHandle = user?.role === 'admin' || user?.role === 'manager';
  const defaultDepartmentId = user?.employee?.department_id || '';

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [incidents, setIncidents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    reported: 0,
    investigating: 0,
    resolved: 0,
    minor_count: 0,
    moderate_count: 0,
    severe_count: 0,
    resolution_rate: 100,
    severity_penalty_score: 100,
    safety_score: 100,
  });

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  // Detail Sheet
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [detailIncident, setDetailIncident] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Create / Edit Incident Sheet
  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [editingIncident, setEditingIncident] = useState(null);
  const [incidentForm, setIncidentForm] = useState(() =>
    emptyIncidentForm(defaultDepartmentId)
  );
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Follow-up Mitigation Sheet (Manager & Admin)
  const [mitigationSheetOpen, setMitigationSheetOpen] = useState(false);
  const [mitigationIncident, setMitigationIncident] = useState(null);
  const [mitigationForm, setMitigationForm] = useState({
    status: 'investigating',
    severity: 'minor',
  });
  const [mitigationError, setMitigationError] = useState('');
  const [mitigationSubmitting, setMitigationSubmitting] = useState(false);

  // Delete Dialog
  const [deletingIncident, setDeletingIncident] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAllData = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    try {
      const data = await safetyIncidentService.getSafetyIncidents({
        search: search.trim(),
        status: statusFilter,
        severity: severityFilter,
        department_id: departmentFilter,
      });

      setIncidents(data?.incidents || []);
      setDepartments(data?.departments || []);
      setSummary(
        data?.summary || {
          total: 0,
          reported: 0,
          investigating: 0,
          resolved: 0,
          minor_count: 0,
          moderate_count: 0,
          severe_count: 0,
          resolution_rate: 100,
          severity_penalty_score: 100,
          safety_score: 100,
        }
      );
    } catch (err) {
      if (!silent) {
        setErrorMsg(
          extractApiError(err, 'Gagal memuat data laporan insiden K3.').message
        );
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [search, statusFilter, severityFilter, departmentFilter]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }));

  const hasActiveFilters = useMemo(
    () => Boolean(search.trim() || statusFilter || severityFilter || departmentFilter),
    [search, statusFilter, severityFilter, departmentFilter]
  );

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setSeverityFilter('');
    setDepartmentFilter('');
  };

  // Detail Handler
  const openDetailSheet = useCallback(async (incident) => {
    setDetailIncident(incident);
    setDetailSheetOpen(true);
    setDetailLoading(true);

    try {
      const detail = await safetyIncidentService.getSafetyIncident(incident.id);
      if (detail) {
        setDetailIncident(detail);
      }
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal memuat detail insiden K3.').message);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // Create / Edit Handlers
  const openCreateSheet = useCallback(() => {
    setEditingIncident(null);
    setIncidentForm(emptyIncidentForm(defaultDepartmentId));
    setFormError('');
    setFormSheetOpen(true);
  }, [defaultDepartmentId]);

  const openEditSheet = useCallback((incident) => {
    setEditingIncident(incident);
    setIncidentForm({
      incident_date: toApiDate(incident.incident_date) || toISODateLocal(),
      location: incident.location || '',
      severity: incident.severity || 'minor',
      department_id: incident.department_id ? String(incident.department_id) : '',
      description: incident.description || '',
    });
    setFormError('');
    setFormSheetOpen(true);
  }, []);

  const handleIncidentSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const apiDate = toApiDate(incidentForm.incident_date);
    if (!apiDate) {
      setFormError('Tanggal kejadian insiden K3 wajib dipilih.');
      return;
    }

    if (incidentForm.location.trim().length < 3) {
      setFormError('Lokasi kejadian minimal 3 karakter.');
      return;
    }

    if (incidentForm.description.trim().length < 10) {
      setFormError('Deskripsi kronologi minimal 10 karakter agar mudah ditindaklanjuti.');
      return;
    }

    setFormSubmitting(true);

    const payload = {
      incident_date: apiDate,
      location: incidentForm.location.trim(),
      severity: incidentForm.severity,
      description: incidentForm.description.trim(),
    };

    if (incidentForm.department_id) {
      payload.department_id = Number(incidentForm.department_id);
    }

    try {
      if (editingIncident) {
        const res = await safetyIncidentService.updateSafetyIncident(
          editingIncident.id,
          payload
        );
        toast.success(res.message || 'Laporan insiden K3 berhasil diperbarui.');
      } else {
        const res = await safetyIncidentService.createSafetyIncident(payload);
        toast.success(res.message || 'Laporan insiden K3 berhasil dikirim.');
      }
      setFormSheetOpen(false);
      markWorkspaceMutated('safety-incidents');
      await loadAllData({ silent: true });
    } catch (err) {
      setFormError(
        extractApiError(err, 'Gagal menyimpan laporan insiden K3.').message
      );
    } finally {
      setFormSubmitting(false);
    }
  };

  // Mitigation Follow-up Handlers (Manager & Admin)
  const openMitigationSheet = useCallback((incident) => {
    setMitigationIncident(incident);
    setMitigationForm({
      status:
        incident.status === 'reported'
          ? 'investigating'
          : incident.status || 'investigating',
      severity: incident.severity || 'minor',
    });
    setMitigationError('');
    setMitigationSheetOpen(true);
  }, []);

  const handleMitigationSubmit = async (e) => {
    e.preventDefault();
    if (!mitigationIncident) return;

    setMitigationSubmitting(true);
    setMitigationError('');

    try {
      const res = await safetyIncidentService.updateSafetyIncident(
        mitigationIncident.id,
        {
          status: mitigationForm.status,
          severity: mitigationForm.severity,
        }
      );
      toast.success(res.message || 'Status penanganan insiden K3 berhasil diperbarui.');
      setMitigationSheetOpen(false);
      markWorkspaceMutated('safety-incidents');
      await loadAllData({ silent: true });
    } catch (err) {
      setMitigationError(
        extractApiError(err, 'Gagal memperbarui status penanganan insiden K3.').message
      );
    } finally {
      setMitigationSubmitting(false);
    }
  };

  // Delete Handler
  const handleConfirmDelete = async () => {
    if (!deletingIncident) return;
    setDeleteLoading(true);

    try {
      const targetId = deletingIncident.id;
      const res = await safetyIncidentService.deleteSafetyIncident(targetId);
      toast.success(res.message || 'Laporan insiden K3 berhasil dihapus.');
      setDeletingIncident(null);
      if (detailIncident?.id === targetId) {
        setDetailSheetOpen(false);
        setDetailIncident(null);
      }
      markWorkspaceMutated('safety-incidents');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(
        extractApiError(err, 'Laporan insiden K3 tidak dapat dihapus.').message
      );
      setDeletingIncident(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const columns = useMemo(() => {
    const cols = [];

    if (!isEmployee) {
      cols.push({
        accessorFn: (row) => row.reporter?.full_name || '-',
        id: 'reporter',
        header: 'Pelapor',
        size: 210,
        minSize: 150,
        maxSize: 340,
        cell: ({ row }) => {
          const rep = row.original.reporter || {};
          const name = rep.full_name || '-';
          const code = rep.employee_code || '';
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
      });
    }

    cols.push(
      {
        accessorFn: (row) => row.department?.name || '-',
        id: 'department',
        header: 'Departemen',
        size: 165,
        minSize: 115,
        maxSize: 290,
        cell: ({ row }) => {
          const dept = row.original.department;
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
      },
      {
        accessorFn: (row) => toApiDate(row.incident_date) || '',
        id: 'incident_date',
        header: 'Tanggal Kejadian',
        size: 155,
        minSize: 130,
        maxSize: 220,
        cell: ({ row }) => {
          const formatted = formatDate(row.original.incident_date);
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
        accessorKey: 'location',
        header: 'Lokasi',
        size: 245,
        minSize: 165,
        maxSize: 380,
        cell: ({ row }) => {
          const location = row.original.location || '-';
          return (
            <div className="flex min-w-0 items-center gap-2" title={location}>
              <IssueKeyChip
                prefix="INC"
                id={row.original.id}
                tone={row.original.severity === 'severe' ? 'danger' : 'neutral'}
                size="sm"
              />
              <span className="min-w-0 truncate text-xs font-medium text-foreground">
                {location}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: 'severity',
        header: 'Keparahan',
        size: 120,
        minSize: 100,
        maxSize: 180,
        cell: ({ row }) => {
          const meta = getSeverityMeta(row.original.severity);
          return (
            <div className="whitespace-nowrap">
              <StatusBadge
                status={meta.status}
                label={meta.label}
                appearance={row.original.severity === 'severe' ? 'bold' : 'subtle'}
              />
            </div>
          );
        },
      },
      {
        accessorKey: 'description',
        header: 'Kronologi Insiden',
        size: 290,
        minSize: 170,
        maxSize: 520,
        cell: ({ row }) => (
          <span
            className="block truncate text-xs text-muted-foreground"
            title={row.original.description || '-'}
          >
            {row.original.description || '-'}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        size: 135,
        minSize: 110,
        maxSize: 200,
        cell: ({ row }) => {
          const meta = getIncidentStatusMeta(row.original.status);
          return (
            <div className="whitespace-nowrap">
              <StatusBadge status={meta.status} label={meta.label} />
            </div>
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
          const items = [];

          if (canHandle) {
            items.push({
              key: 'mitigate',
              label: 'Tindak Lanjut K3',
              icon: ShieldCheck,
              onSelect: () => openMitigationSheet(item),
            });
          }

          if (canHandle || item.status === 'reported') {
            items.push({
              key: 'edit',
              label: 'Ubah Laporan',
              icon: Edit3,
              onSelect: () => openEditSheet(item),
            });
          }

          if (item.status === 'reported' || canHandle) {
            items.push({
              key: 'delete',
              label: 'Hapus',
              icon: Trash2,
              variant: 'destructive',
              title:
                item.status !== 'reported'
                  ? 'Laporan sedang diinvestigasi/selesai (jejak audit K3 dilindungi)'
                  : 'Hapus laporan',
              onSelect: () => setDeletingIncident(item),
            });
          }

          if (items.length === 0) {
            return null;
          }

          return <RowActionsMenu ariaLabel="Aksi insiden K3" items={items} />;
        },
      }
    );

    return cols;
  }, [isEmployee, canHandle, openEditSheet, openMitigationSheet]);

  const safetyScore = Number(summary.safety_score ?? 100);
  const resolutionRate = Number(summary.resolution_rate ?? 100);
  const severeCount = Number(summary.severe_count ?? 0);

  const detailSeverityMeta = detailIncident ? getSeverityMeta(detailIncident.severity) : null;
  const detailStatusMeta = detailIncident ? getIncidentStatusMeta(detailIncident.status) : null;

  return (
    <AppShell
      title={isEmployee ? 'Laporan Insiden K3 Saya' : 'Insiden Keselamatan Kerja (K3)'}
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
              label="Total Insiden K3"
              value={summary.total ?? 0}
              unit="insiden"
              hint={`${summary.reported ?? 0} dilaporkan · ${summary.investigating ?? 0} investigasi`}
            />

            <KpiStatCard
              label="Skor Keselamatan K3"
              value={safetyScore.toFixed(1)}
              statusTone={
                safetyScore >= 75 ? 'success' : safetyScore >= 50 ? 'warning' : 'danger'
              }
              statusLabel={`Penalti berat ${Number(
                summary.severity_penalty_score ?? 100
              ).toFixed(0)} / 100`}
            />

            <KpiStatCard
              label="Insiden Berat"
              value={severeCount}
              unit="kasus"
              statusTone={severeCount > 0 ? 'danger' : 'success'}
              statusLabel={`${summary.moderate_count ?? 0} sedang · ${summary.minor_count ?? 0} ringan`}
            />

            <KpiStatCard
              label="Tingkat Penyelesaian"
              value={`${resolutionRate.toFixed(1)}%`}
              statusTone={resolutionRate >= 75 ? 'success' : 'warning'}
              statusLabel={`${summary.resolved ?? 0} selesai ditangani`}
            />
          </section>
        )}

        {/* Row 2: Safety Incidents DataTable */}
        <DataTable
          title={isEmployee ? 'Riwayat Insiden K3 Saya' : 'Daftar Laporan Insiden K3'}
          countLabel="insiden"
          columns={columns}
          data={incidents}
          loading={loading}
          error={errorMsg}
          onRetry={loadAllData}
          searchable
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder={
            isEmployee
              ? 'Cari lokasi, deskripsi, atau departemen...'
              : 'Cari pelapor, lokasi, deskripsi, atau departemen...'
          }
          pageSize={10}
          onRowClick={(row) => openDetailSheet(row)}
          emptyTitle={
            hasActiveFilters
              ? 'Tidak ada insiden K3 sesuai filter'
              : 'Belum ada laporan insiden K3'
          }
          emptyDescription={
            hasActiveFilters
              ? 'Ubah kata kunci pencarian atau setel ulang filter untuk melihat laporan insiden.'
              : 'Laporkan bahaya kerja, kerusakan peralatan, atau insiden keselamatan agar segera dimitigasi.'
          }
          emptyAction={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {hasActiveFilters && (
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  <RotateCcw className="size-4" data-icon="inline-start" />
                  Reset Filter
                </Button>
              )}
              <Button variant="default" size="sm" onClick={openCreateSheet}>
                <Plus className="size-4" data-icon="inline-start" />
                Laporkan Insiden K3
              </Button>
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
                  id="si-filter-status"
                  size="sm"
                  aria-label="Filter status insiden K3"
                  className="h-8 w-40 rounded-[6px] text-xs data-[size=default]:h-8"
                >
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
                    <SelectItem value="reported">Dilaporkan</SelectItem>
                    <SelectItem value="investigating">Investigasi</SelectItem>
                    <SelectItem value="resolved">Selesai</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>

              <Select
                name="filter_severity"
                value={severityFilter || ALL_VALUE}
                onValueChange={(val) => setSeverityFilter(val === ALL_VALUE ? '' : val)}
              >
                <SelectTrigger
                  id="si-filter-severity"
                  size="sm"
                  aria-label="Filter tingkat keparahan K3"
                  className="h-8 w-40 rounded-[6px] text-xs data-[size=default]:h-8"
                >
                  <SelectValue placeholder="Semua Keparahan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={ALL_VALUE}>Semua Keparahan</SelectItem>
                    <SelectItem value="severe">Berat</SelectItem>
                    <SelectItem value="moderate">Sedang</SelectItem>
                    <SelectItem value="minor">Ringan</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>

              <Select
                name="filter_department_id"
                value={departmentFilter || ALL_VALUE}
                onValueChange={(val) => setDepartmentFilter(val === ALL_VALUE ? '' : val)}
              >
                <SelectTrigger
                  id="si-filter-department"
                  size="sm"
                  aria-label="Filter departemen insiden K3"
                  className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
                >
                  <SelectValue placeholder="Semua Departemen" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={ALL_VALUE}>Semua Departemen</SelectItem>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={String(dept.id)}>
                        <span className="inline-flex items-center gap-2">
                          <span className="font-mono text-xs font-normal text-muted-foreground">
                            {dept.code}
                          </span>
                          <span>{dept.name}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>

              <AnimatePresence initial={false}>
                {hasActiveFilters && (
                  <motion.div
                    key="si-reset-filters"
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
            <Button
              variant="default"
              size="sm"
              className="h-8 rounded-[6px] text-xs"
              onClick={openCreateSheet}
            >
              <Plus className="size-4" data-icon="inline-start" />
              Laporkan Insiden K3
            </Button>
          }
        />
      </div>

      {/* Sheet 1: Detail Insiden K3 */}
      <FormSheet
        open={detailSheetOpen && Boolean(detailIncident)}
        onOpenChange={setDetailSheetOpen}
        title="Detail Laporan Insiden K3"
        description={
          detailIncident
            ? `Dicatat ${formatDateTime(detailIncident.created_at)}`
            : undefined
        }
        headerBadge={
          detailIncident && (
            <>
              <IssueKeyChip
                prefix="INC"
                id={detailIncident.id}
                tone={detailIncident.severity === 'severe' ? 'danger' : 'neutral'}
              />
              {detailStatusMeta && (
                <StatusBadge
                  status={detailStatusMeta.status}
                  label={detailStatusMeta.label}
                />
              )}
              {detailSeverityMeta && (
                <StatusBadge
                  status={detailSeverityMeta.status}
                  label={`Keparahan: ${detailSeverityMeta.label}`}
                  appearance={detailIncident.severity === 'severe' ? 'bold' : 'subtle'}
                />
              )}
            </>
          )
        }
        metaTitle="Detail Insiden K3"
        metaPanel={
          detailIncident && (
            <div className="flex flex-col gap-4 text-xs">
              <div>
                <span className="mb-2 block text-[11px] text-muted-foreground">Pelapor</span>
                <ReporterDetailIdentity reporter={detailIncident.reporter} />
              </div>

              <Separator />

              <dl className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-muted-foreground">Departemen</dt>
                  <dd className="flex flex-wrap items-center justify-end gap-1.5 text-right font-medium text-foreground">
                    <DepartmentDetailIdentity department={detailIncident.department} />
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Tanggal Kejadian</dt>
                  <dd className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                    <Calendar className="size-3.5 text-muted-foreground" />
                    {formatDate(detailIncident.incident_date)}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Keparahan</dt>
                  <dd>
                    {detailSeverityMeta && (
                      <StatusBadge
                        status={detailSeverityMeta.status}
                        label={detailSeverityMeta.label}
                        appearance={detailIncident.severity === 'severe' ? 'bold' : 'subtle'}
                      />
                    )}
                  </dd>
                </div>

                <div className="flex flex-col gap-1 pt-1">
                  <dt className="text-muted-foreground">Progres Penanganan</dt>
                  <dd className="leading-relaxed text-foreground">
                    {detailStatusMeta?.detailText || '-'}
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
            {canHandle && detailIncident && (
              <Button
                variant="default"
                onClick={() => {
                  const target = detailIncident;
                  setDetailSheetOpen(false);
                  openMitigationSheet(target);
                }}
              >
                <ShieldCheck className="size-4" data-icon="inline-start" />
                Tindak Lanjut K3
              </Button>
            )}
            {isEmployee && detailIncident?.status === 'reported' && (
              <Button
                variant="default"
                onClick={() => {
                  const target = detailIncident;
                  setDetailSheetOpen(false);
                  openEditSheet(target);
                }}
              >
                <Edit3 className="size-4" data-icon="inline-start" />
                Ubah Laporan
              </Button>
            )}
          </>
        }
      >
        {detailIncident && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-2 text-base font-bold tracking-[-0.02em] text-foreground">
              <MapPin className="size-4 shrink-0 text-primary" />
              <span>{detailIncident.location}</span>
            </div>

            <div className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
              <span className="text-xs font-semibold text-foreground">
                Kronologi &amp; Deskripsi Insiden K3
              </span>
              <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                {detailIncident.description}
              </p>
            </div>

            <div className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
              <span className="text-xs font-semibold text-foreground">
                Evaluasi Keparahan
              </span>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {detailSeverityMeta?.detailText || '-'}
              </p>
            </div>
          </div>
        )}
      </FormSheet>

      {/* Sheet 2: Tambah / Ubah Laporan Insiden K3 */}
      <FormSheet
        open={formSheetOpen}
        onOpenChange={setFormSheetOpen}
        title={editingIncident ? 'Ubah Laporan Insiden K3' : 'Laporkan Insiden K3'}
        description="Laporkan insiden atau potensi bahaya keselamatan kerja agar segera dimitigasi secara preventif."
        headerBadge={
          editingIncident && (
            <>
              <IssueKeyChip
                prefix="INC"
                id={editingIncident.id}
                tone={editingIncident.severity === 'severe' ? 'danger' : 'neutral'}
              />
              <StatusBadge
                status={getIncidentStatusMeta(editingIncident.status).status}
                label={getIncidentStatusMeta(editingIncident.status).label}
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
              onClick={() => setFormSheetOpen(false)}
              disabled={formSubmitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="default"
              form="safety-incident-form"
              disabled={formSubmitting}
            >
              {formSubmitting && <Spinner data-icon="inline-start" />}
              {formSubmitting
                ? 'Menyimpan...'
                : editingIncident
                  ? 'Simpan Perubahan'
                  : 'Kirim Laporan K3'}
            </Button>
          </>
        }
      >
        <form
          id="safety-incident-form"
          onSubmit={handleIncidentSubmit}
          className="flex flex-col gap-5"
        >
          <AnimatePresence initial={false}>
            {formError && (
              <motion.div
                key="si-form-error"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="si-date" className="text-xs font-semibold">
                Tanggal Kejadian <span className="text-danger">*</span>
              </Label>
              <DatePicker
                id="si-date"
                ariaLabel="Tanggal Kejadian"
                value={incidentForm.incident_date}
                onChange={(val) =>
                  setIncidentForm((prev) => ({ ...prev, incident_date: val }))
                }
                className="h-9 rounded-[6px]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="si-severity" className="text-xs font-semibold">
                Tingkat Keparahan <span className="text-danger">*</span>
              </Label>
              <Select
                name="severity"
                value={incidentForm.severity}
                onValueChange={(val) =>
                  setIncidentForm((prev) => ({ ...prev, severity: val }))
                }
              >
                <SelectTrigger id="si-severity" className="h-9 w-full rounded-[6px]">
                  <SelectValue placeholder="Pilih Keparahan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="minor">Ringan (Minor)</SelectItem>
                    <SelectItem value="moderate">Sedang (Moderate)</SelectItem>
                    <SelectItem value="severe">Berat (Severe)</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="si-location" className="text-xs font-semibold">
              Lokasi Kejadian <span className="text-danger">*</span>
            </Label>
            <Input
              id="si-location"
              value={incidentForm.location}
              onChange={(e) =>
                setIncidentForm((prev) => ({ ...prev, location: e.target.value }))
              }
              placeholder="Contoh: Ruang Server Lantai 3 atau Tangga Darurat Timur"
              className="h-9 rounded-[6px]"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="si-department" className="text-xs font-semibold">
              Departemen Terkait
            </Label>
            <Select
              name="department_id"
              value={incidentForm.department_id || AUTO_DEPARTMENT_VALUE}
              onValueChange={(val) =>
                setIncidentForm((prev) => ({
                  ...prev,
                  department_id: val === AUTO_DEPARTMENT_VALUE ? '' : val,
                }))
              }
            >
              <SelectTrigger id="si-department" className="h-9 w-full rounded-[6px]">
                <SelectValue placeholder="Otomatis sesuai departemen saya" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={AUTO_DEPARTMENT_VALUE}>
                    Otomatis sesuai departemen saya
                  </SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={String(dept.id)}>
                      <span className="inline-flex items-center gap-2">
                        <span className="font-mono text-xs font-normal text-muted-foreground">
                          {dept.code}
                        </span>
                        <span>{dept.name}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="si-description" className="text-xs font-semibold">
              Kronologi &amp; Deskripsi Bahaya <span className="text-danger">*</span>
            </Label>
            <Textarea
              id="si-description"
              rows={4}
              required
              value={incidentForm.description}
              onChange={(e) =>
                setIncidentForm((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Jelaskan kondisi bahaya, peralatan terdampak, serta langkah pengamanan awal..."
              className="rounded-[6px]"
            />
            <p className="text-xs text-muted-foreground tabular-nums">
              Minimal 10 karakter ({incidentForm.description.trim().length} karakter tertulis).
            </p>
          </div>
        </form>
      </FormSheet>

      {/* Sheet 3: Tindak Lanjut & Mitigasi K3 (Manager & Admin) */}
      {canHandle && (
        <FormSheet
          open={mitigationSheetOpen && Boolean(mitigationIncident)}
          onOpenChange={setMitigationSheetOpen}
          title="Tindak Lanjut Mitigasi K3"
          description={
            mitigationIncident
              ? `${mitigationIncident.location} · Pelapor: ${mitigationIncident.reporter?.full_name || '-'}`
              : undefined
          }
          headerBadge={
            mitigationIncident && (
              <>
                <IssueKeyChip
                  prefix="INC"
                  id={mitigationIncident.id}
                  tone={mitigationIncident.severity === 'severe' ? 'danger' : 'neutral'}
                />
                <StatusBadge
                  status={getIncidentStatusMeta(mitigationIncident.status).status}
                  label={getIncidentStatusMeta(mitigationIncident.status).label}
                />
                <StatusBadge
                  status={getSeverityMeta(mitigationIncident.severity).status}
                  label={getSeverityMeta(mitigationIncident.severity).label}
                  appearance={mitigationIncident.severity === 'severe' ? 'bold' : 'subtle'}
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
                onClick={() => setMitigationSheetOpen(false)}
                disabled={mitigationSubmitting}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="default"
                form="safety-mitigation-form"
                disabled={mitigationSubmitting}
              >
                {mitigationSubmitting && <Spinner data-icon="inline-start" />}
                {mitigationSubmitting ? 'Menyimpan...' : 'Simpan Status K3'}
              </Button>
            </>
          }
        >
          {mitigationIncident && (
            <form
              id="safety-mitigation-form"
              onSubmit={handleMitigationSubmit}
              className="flex flex-col gap-5"
            >
              <AnimatePresence initial={false}>
                {mitigationError && (
                  <motion.div
                    key="si-mitigation-error"
                    role="alert"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                    className="flex items-start gap-2.5 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    <span>{mitigationError}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Ringkasan Kronologi
                </span>
                <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                  {mitigationIncident.description}
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="si-mitigation-status" className="text-xs font-semibold">
                  Status Penanganan K3 <span className="text-danger">*</span>
                </Label>
                <Select
                  name="status"
                  value={mitigationForm.status}
                  onValueChange={(val) =>
                    setMitigationForm((prev) => ({ ...prev, status: val }))
                  }
                >
                  <SelectTrigger
                    id="si-mitigation-status"
                    className="h-9 w-full rounded-[6px]"
                  >
                    <SelectValue placeholder="Pilih Status Penanganan" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="reported">Dilaporkan (Reported)</SelectItem>
                      <SelectItem value="investigating">Investigasi (Investigating)</SelectItem>
                      <SelectItem value="resolved">Selesai Dimitigasi (Resolved)</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="si-mitigation-severity" className="text-xs font-semibold">
                  Evaluasi Tingkat Keparahan
                </Label>
                <Select
                  name="severity"
                  value={mitigationForm.severity}
                  onValueChange={(val) =>
                    setMitigationForm((prev) => ({ ...prev, severity: val }))
                  }
                >
                  <SelectTrigger
                    id="si-mitigation-severity"
                    className="h-9 w-full rounded-[6px]"
                  >
                    <SelectValue placeholder="Pilih Keparahan" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="minor">Ringan (Minor)</SelectItem>
                      <SelectItem value="moderate">Sedang (Moderate)</SelectItem>
                      <SelectItem value="severe">Berat (Severe)</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </form>
          )}
        </FormSheet>
      )}

      {/* Dialog Konfirmasi Hapus */}
      <ConfirmDialog
        open={Boolean(deletingIncident)}
        onOpenChange={(open) => {
          if (!open) setDeletingIncident(null);
        }}
        title="Hapus Laporan Insiden K3?"
        description={
          deletingIncident ? (
            <>
              Laporan insiden K3 di{' '}
              <span className="font-semibold text-foreground">
                {deletingIncident.location}
              </span>{' '}
              akan dihapus.
              {deletingIncident.status !== 'reported' && (
                <span className="mt-2 block text-xs text-danger">
                  Perhatian: Laporan ini sudah berstatus{' '}
                  {getIncidentStatusMeta(deletingIncident.status).label}. Penghapusan akan
                  ditolak sistem untuk menjaga jejak audit K3.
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
