import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Clock,
  Edit3,
  GraduationCap,
  Plus,
  RotateCcw,
  Trash2,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import {
  formatDate,
  parseISODateLocal,
  toApiDate,
  toISODateLocal,
} from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { extractApiError } from '@/services/api';
import { trainingService } from '@/services/trainingService';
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

const DEFAULT_CATEGORY_SUGGESTIONS = [
  'Teknis & Rekayasa',
  'Keselamatan & K3',
  'Kepemimpinan & Manajemen',
  'Kesejahteraan & Produktivitas',
];

const PARTICIPATION_STATUS_META = {
  enrolled: { status: 'enrolled', label: 'Terdaftar' },
  completed: { status: 'completed', label: 'Selesai' },
  dropped: { tone: 'danger', label: 'Berhenti' },
};

function getScheduleMeta(startDateStr, endDateStr) {
  const start = parseISODateLocal(startDateStr);
  const end = parseISODateLocal(endDateStr);
  if (!start || !end) {
    return { label: 'Terjadwal', tone: 'neutral' };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (today < start) {
    return { label: 'Akan Datang', tone: 'info' };
  }

  if (today > end) {
    return { label: 'Selesai', tone: 'neutral' };
  }

  return { label: 'Sedang Berjalan', tone: 'success' };
}

function emptyTrainingForm() {
  const start = new Date();
  start.setDate(start.getDate() + 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  return {
    title: '',
    category: 'Teknis & Rekayasa',
    provider: '',
    duration_hours: '8',
    start_date: toISODateLocal(start),
    end_date: toISODateLocal(end),
  };
}

export default function TrainingsPage() {
  const shouldReduceMotion = useReducedMotion();

  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [trainings, setTrainings] = useState([]);
  const [categories, setCategories] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    upcoming: 0,
    ongoing: 0,
    ended: 0,
    total_duration_hours: 0,
    total_participations: 0,
  });

  // Filters
  const [search, setSearch] = useState('');
  const [scheduleFilter, setScheduleFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  // Detail Slide-Over Sheet State
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedTraining, setSelectedTraining] = useState(null);

  // Create / Edit Slide-Over Sheet State
  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [editingTraining, setEditingTraining] = useState(null);
  const [form, setForm] = useState(emptyTrainingForm());
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Delete Confirmation Dialog State
  const [deletingTraining, setDeletingTraining] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAllData = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    try {
      const data = await trainingService.getTrainings({
        search: search.trim(),
        schedule_status: scheduleFilter,
        category: categoryFilter,
      });

      setTrainings(data?.trainings || []);
      setCategories(data?.categories || []);
      setSummary(
        data?.summary || {
          total: 0,
          upcoming: 0,
          ongoing: 0,
          ended: 0,
          total_duration_hours: 0,
          total_participations: 0,
        }
      );
      setHasLoaded(true);
    } catch (err) {
      if (!silent) {
        setErrorMsg(extractApiError(err, 'Gagal memuat katalog pelatihan.').message);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [search, scheduleFilter, categoryFilter]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }));

  const hasActiveFilters = useMemo(
    () => Boolean(search.trim() || scheduleFilter || categoryFilter),
    [search, scheduleFilter, categoryFilter]
  );

  const resetFilters = () => {
    setSearch('');
    setScheduleFilter('');
    setCategoryFilter('');
  };

  const categorySuggestions = useMemo(() => {
    const merged = new Set([...DEFAULT_CATEGORY_SUGGESTIONS, ...categories]);
    return Array.from(merged);
  }, [categories]);

  // Detail Handler
  const openDetailSheet = useCallback(async (training) => {
    setSelectedTraining(training);
    setDetailSheetOpen(true);
    setDetailLoading(true);

    try {
      const detail = await trainingService.getTraining(training.id);
      setSelectedTraining(detail);
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal memuat detail program pelatihan.').message);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // Create / Edit Handlers
  const openCreateSheet = useCallback(() => {
    setEditingTraining(null);
    setForm(emptyTrainingForm());
    setFormError('');
    setFormSheetOpen(true);
  }, []);

  const openEditSheet = useCallback((training) => {
    setEditingTraining(training);
    setForm({
      title: training.title || '',
      category: training.category || '',
      provider: training.provider || '',
      duration_hours: String(Number(training.duration_hours || 1)),
      start_date: toApiDate(training.start_date),
      end_date: toApiDate(training.end_date),
    });
    setFormError('');
    setFormSheetOpen(true);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const startDate = toApiDate(form.start_date);
    const endDate = toApiDate(form.end_date);

    if (!startDate || !endDate) {
      setFormError('Tanggal mulai dan tanggal selesai wajib dipilih.');
      return;
    }

    if (endDate < startDate) {
      setFormError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    setSubmitting(true);

    const payload = {
      title: form.title.trim(),
      category: form.category.trim(),
      provider: form.provider.trim(),
      duration_hours: Number(form.duration_hours),
      start_date: startDate,
      end_date: endDate,
    };

    try {
      if (editingTraining) {
        const res = await trainingService.updateTraining(editingTraining.id, payload);
        toast.success(res.message || 'Program pelatihan berhasil diperbarui.');
      } else {
        const res = await trainingService.createTraining(payload);
        toast.success(res.message || 'Program pelatihan berhasil ditambahkan.');
      }
      setFormSheetOpen(false);
      markWorkspaceMutated('trainings');
      await loadAllData({ silent: true });
    } catch (err) {
      setFormError(extractApiError(err, 'Gagal menyimpan program pelatihan.').message);
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Handler
  const handleConfirmDelete = async () => {
    if (!deletingTraining) return;
    setDeleteLoading(true);

    try {
      const targetId = deletingTraining.id;
      const res = await trainingService.deleteTraining(targetId);
      toast.success(res.message || 'Program pelatihan berhasil dihapus.');
      setDeletingTraining(null);
      if (selectedTraining?.id === targetId) {
        setDetailSheetOpen(false);
        setSelectedTraining(null);
      }
      markWorkspaceMutated('trainings');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Program pelatihan tidak dapat dihapus.').message);
      setDeletingTraining(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const activeScheduleCount = Number(summary.ongoing || 0) + Number(summary.upcoming || 0);

  const columns = useMemo(
    () => [
      {
        accessorKey: 'title',
        header: 'Judul Program',
        size: 270,
        minSize: 160,
        maxSize: 480,
        cell: ({ row }) => (
          <div className="flex min-w-0 items-center gap-2" title={row.original.title}>
            <IssueKeyChip prefix="TRN" id={row.original.id} size="sm" />
            <span className="min-w-0 truncate text-sm font-medium text-foreground">
              {row.original.title}
            </span>
          </div>
        ),
      },
      {
        accessorKey: 'category',
        header: 'Kategori',
        size: 185,
        minSize: 125,
        maxSize: 320,
        cell: ({ row }) => {
          const category = row.original.category;
          return (
            <span
              className="block truncate text-sm text-foreground"
              title={category || undefined}
            >
              {category || '-'}
            </span>
          );
        },
      },
      {
        accessorKey: 'provider',
        header: 'Penyelenggara',
        size: 200,
        minSize: 130,
        maxSize: 340,
        cell: ({ row }) => {
          const provider = row.original.provider;
          return (
            <span
              className="block truncate text-sm text-muted-foreground"
              title={provider || undefined}
            >
              {provider || '-'}
            </span>
          );
        },
      },
      {
        accessorFn: (row) => Number(row.duration_hours || 0),
        id: 'duration_hours',
        header: 'Durasi',
        size: 105,
        minSize: 84,
        maxSize: 180,
        cell: ({ row }) => {
          const hours = Number(row.original.duration_hours || 0);
          const formattedHours = Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
          const label = `${formattedHours} jam`;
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
        accessorKey: 'start_date',
        header: 'Tanggal Mulai',
        size: 165,
        minSize: 130,
        maxSize: 240,
        cell: ({ row }) => {
          const formatted = formatDate(row.original.start_date);
          return (
            <span
              className="block truncate text-sm text-foreground tabular-nums"
              title={formatted}
            >
              {formatted}
            </span>
          );
        },
      },
      {
        accessorKey: 'end_date',
        header: 'Tanggal Selesai',
        size: 165,
        minSize: 130,
        maxSize: 240,
        cell: ({ row }) => {
          const formatted = formatDate(row.original.end_date);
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
        accessorFn: (row) => getScheduleMeta(row.start_date, row.end_date).label,
        id: 'schedule_status',
        header: 'Status Jadwal',
        size: 140,
        minSize: 110,
        maxSize: 210,
        cell: ({ row }) => {
          const scheduleMeta = getScheduleMeta(row.original.start_date, row.original.end_date);
          return <StatusBadge tone={scheduleMeta.tone} label={scheduleMeta.label} />;
        },
      },
      {
        accessorFn: (row) => Number(row.participations_count || 0),
        id: 'participations_count',
        header: 'Peserta',
        size: 135,
        minSize: 96,
        maxSize: 220,
        cell: ({ row }) => {
          const total = Number(row.original.participations_count || 0);
          const hasCompleted = row.original.completed_participations_count != null;
          const completed = hasCompleted ? Number(row.original.completed_participations_count) : 0;
          const label = hasCompleted
            ? `${total} (${completed} selesai)`
            : `${total} peserta`;
          return (
            <span
              className="block truncate text-sm font-medium text-foreground tabular-nums"
              title={
                hasCompleted
                  ? `${total} peserta, ${completed} selesai`
                  : `${total} peserta`
              }
            >
              {label}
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
          const inUse = Number(item.participations_count || 0) > 0;
          return (
            <RowActionsMenu
              ariaLabel={`Aksi untuk ${item.title}`}
              items={[
                {
                  key: 'edit',
                  label: 'Ubah',
                  icon: Edit3,
                  onSelect: () => openEditSheet(item),
                },
                { type: 'separator' },
                {
                  key: 'delete',
                  label: 'Hapus',
                  icon: Trash2,
                  variant: 'destructive',
                  title: inUse
                    ? 'Masih memiliki peserta terdaftar (penghapusan ditolak sistem)'
                    : 'Hapus Pelatihan',
                  onSelect: () => setDeletingTraining(item),
                },
              ]}
            />
          );
        },
      },
    ],
    [openEditSheet]
  );

  const selectedScheduleMeta = selectedTraining
    ? getScheduleMeta(selectedTraining.start_date, selectedTraining.end_date)
    : null;

  return (
    <AppShell title="Katalog Pelatihan" breadcrumb="Kesejahteraan">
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
              label="Total Program"
              value={summary.total}
              unit="program"
              icon={GraduationCap}
              hint={`${categories.length} kategori`}
            />

            <KpiStatCard
              label="Jadwal Aktif"
              value={activeScheduleCount}
              unit="program"
              icon={Calendar}
              status={Number(summary.ongoing || 0) > 0 ? 'active' : 'planned'}
              statusLabel={`${summary.ongoing} berjalan · ${summary.upcoming} mendatang`}
            />

            <KpiStatCard
              label="Durasi Kurikulum"
              value={Number(summary.total_duration_hours || 0).toFixed(1)}
              unit="jam"
              icon={Clock}
              hint="Total jam pelatihan"
            />

            <KpiStatCard
              label="Partisipasi Peserta"
              value={summary.total_participations}
              unit="peserta"
              icon={Users}
              hint="Total keikutsertaan"
            />
          </section>
        )}

        {/* Row 2: Training Catalog DataTable */}
        <DataTable
          title="Program Pelatihan"
          countLabel="program"
          columns={columns}
          data={trainings}
          loading={loading}
          error={errorMsg}
          onRetry={loadAllData}
          searchable
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Cari judul, kategori, atau penyelenggara..."
          pageSize={10}
          onRowClick={openDetailSheet}
          emptyTitle={
            hasActiveFilters
              ? 'Tidak ada program pelatihan yang sesuai filter'
              : 'Belum ada program pelatihan'
          }
          emptyDescription={
            hasActiveFilters
              ? 'Coba ubah kata kunci pencarian atau setel ulang filter jadwal dan kategori.'
              : 'Tambahkan program pelatihan baru untuk mendokumentasikan pengembangan kompetensi tim.'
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
              <Button
                variant="default"
                size="sm"
                onClick={openCreateSheet}
                className="h-8 rounded-[6px] px-3 text-xs"
              >
                <Plus data-icon="inline-start" className="size-4" />
                Tambah Pelatihan
              </Button>
            </div>
          }
          filterSlot={
            <div className="flex flex-wrap items-center gap-2">
              <Select
                name="filter_schedule"
                value={scheduleFilter || ALL_VALUE}
                onValueChange={(val) => setScheduleFilter(val === ALL_VALUE ? '' : val)}
              >
                <SelectTrigger
                  id="training-filter-schedule"
                  className="h-8 w-40 rounded-[6px] text-xs data-[size=default]:h-8"
                  aria-label="Filter Status Jadwal"
                >
                  <SelectValue placeholder="Semua Jadwal" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={ALL_VALUE}>Semua Jadwal</SelectItem>
                    <SelectItem value="ongoing">Sedang Berjalan</SelectItem>
                    <SelectItem value="upcoming">Akan Datang</SelectItem>
                    <SelectItem value="ended">Selesai</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>

              <Select
                name="filter_category"
                value={categoryFilter || ALL_VALUE}
                onValueChange={(val) => setCategoryFilter(val === ALL_VALUE ? '' : val)}
              >
                <SelectTrigger
                  id="training-filter-category"
                  className="h-8 w-48 rounded-[6px] text-xs data-[size=default]:h-8"
                  aria-label="Filter Kategori Pelatihan"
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

              <AnimatePresence initial={false}>
                {hasActiveFilters && (
                  <motion.div
                    key="training-reset-filter"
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
            <Button
              variant="default"
              size="sm"
              onClick={openCreateSheet}
              className="h-8 rounded-[6px] px-3 text-xs"
            >
              <Plus data-icon="inline-start" className="size-4" />
              Tambah Pelatihan
            </Button>
          }
        />
      </div>

      {/* Detail Slide-Over Sheet */}
      <FormSheet
        open={detailSheetOpen && Boolean(selectedTraining)}
        onOpenChange={setDetailSheetOpen}
        title="Detail Program Pelatihan"
        description={
          selectedTraining
            ? `${selectedTraining.provider} · ${Number(
                selectedTraining.duration_hours || 0
              ).toFixed(1)} jam`
            : undefined
        }
        headerBadge={
          selectedTraining && (
            <>
              <IssueKeyChip prefix="TRN" id={selectedTraining.id} />
              {selectedScheduleMeta && (
                <StatusBadge
                  tone={selectedScheduleMeta.tone}
                  label={selectedScheduleMeta.label}
                />
              )}
            </>
          )
        }
        metaTitle="Informasi Program"
        metaPanel={
          selectedTraining && (
            <dl className="flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Kategori</dt>
                <dd className="text-right font-medium text-foreground">
                  <Badge variant="secondary" className="text-xs">
                    {selectedTraining.category}
                  </Badge>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Penyelenggara</dt>
                <dd className="text-right font-medium text-foreground">
                  {selectedTraining.provider}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Durasi</dt>
                <dd className="font-mono font-semibold text-foreground tabular-nums">
                  {Number(selectedTraining.duration_hours || 0).toFixed(1)} jam
                </dd>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Tanggal Mulai</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {formatDate(selectedTraining.start_date)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Tanggal Selesai</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {formatDate(selectedTraining.end_date)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Jumlah Peserta</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {selectedTraining.participations_count ??
                    selectedTraining.participations?.length ??
                    0}{' '}
                  peserta
                </dd>
              </div>
            </dl>
          )
        }
        loading={detailLoading}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDetailSheetOpen(false)}
            >
              Tutup
            </Button>
            {selectedTraining && (
              <Button
                type="button"
                variant="default"
                onClick={() => {
                  const target = selectedTraining;
                  setDetailSheetOpen(false);
                  openEditSheet(target);
                }}
              >
                <Edit3 data-icon="inline-start" className="size-4" />
                Ubah Pelatihan
              </Button>
            )}
          </>
        }
      >
        {selectedTraining && (
          <div className="flex flex-col gap-5">
            <h4 className="font-heading text-base font-bold tracking-[-0.02em] text-foreground">
              {selectedTraining.title}
            </h4>

            <div className="flex flex-col gap-2">
              <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Deskripsi Program
              </h5>
              <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed text-muted-foreground">
                {selectedTraining.description || 'Belum ada deskripsi program pelatihan.'}
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                  Peserta Terdaftar
                </h5>
                <Badge variant="outline" className="text-xs tabular-nums">
                  {selectedTraining.participations_count ??
                    selectedTraining.participations?.length ??
                    0}{' '}
                  peserta
                </Badge>
              </div>

              {selectedTraining.participations &&
              selectedTraining.participations.length > 0 ? (
                <ul className="divide-y divide-border overflow-hidden rounded-[6px] border border-border bg-[var(--ds-surface)]">
                  {selectedTraining.participations.map((part) => {
                    const statusMeta = PARTICIPATION_STATUS_META[part.status] || {
                      status: part.status,
                      label: part.status,
                    };
                    const empName =
                      part.employee?.full_name || `Pegawai #${part.employee_id}`;
                    const deptName = part.employee?.department?.name || '-';
                    return (
                      <li
                        key={part.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar className="size-8 shrink-0 border border-border">
                            <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                              {getInitials(empName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex min-w-0 flex-col gap-0.5">
                            <span
                              className="truncate font-medium text-foreground"
                              title={empName}
                            >
                              {empName}
                            </span>
                            <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                              {part.employee?.employee_code && (
                                <IssueKeyChip code={part.employee.employee_code} size="sm" />
                              )}
                              <span className="truncate" title={deptName}>
                                {deptName}
                              </span>
                            </span>
                          </div>
                        </div>
                        <StatusBadge
                          status={statusMeta.status}
                          tone={statusMeta.tone}
                          label={statusMeta.label}
                        />
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] py-6 text-center text-xs text-muted-foreground">
                  Belum ada pegawai yang didaftarkan ke program pelatihan ini.
                </p>
              )}
            </div>
          </div>
        )}
      </FormSheet>

      {/* Create / Edit Training FormSheet */}
      <FormSheet
        open={formSheetOpen}
        onOpenChange={(open) => {
          if (!submitting) setFormSheetOpen(open);
        }}
        title={editingTraining ? 'Ubah Program Pelatihan' : 'Tambah Program Pelatihan'}
        description={
          editingTraining
            ? `Perbarui detail kurikulum dan jadwal untuk ${editingTraining.title}.`
            : 'Tambahkan program pelatihan baru ke katalog pengembangan kompetensi.'
        }
        headerBadge={
          editingTraining ? <IssueKeyChip prefix="TRN" id={editingTraining.id} /> : undefined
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
              form="training-form"
              disabled={submitting}
            >
              {submitting && <Spinner data-icon="inline-start" />}
              {submitting
                ? 'Menyimpan...'
                : editingTraining
                  ? 'Simpan Perubahan'
                  : 'Simpan Pelatihan'}
            </Button>
          </>
        }
      >
        <form id="training-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
          <AnimatePresence initial={false}>
            {formError && (
              <motion.div
                key="training-form-error"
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

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="training-title" className="text-xs font-semibold">
                Judul Program Pelatihan <span className="text-danger">*</span>
              </Label>
              <Input
                id="training-title"
                name="title"
                type="text"
                required
                maxLength={200}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Contoh: Manajemen Beban Kerja & Kepatuhan K3"
                className="h-9 rounded-[6px]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="training-category" className="text-xs font-semibold">
                  Kategori <span className="text-danger">*</span>
                </Label>
                <Input
                  id="training-category"
                  name="category"
                  type="text"
                  required
                  maxLength={100}
                  list="training-category-options"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="Teknis & Rekayasa"
                  className="h-9 rounded-[6px]"
                />
                <datalist id="training-category-options">
                  {categorySuggestions.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="training-duration" className="text-xs font-semibold">
                  Durasi (Jam) <span className="text-danger">*</span>
                </Label>
                <Input
                  id="training-duration"
                  name="duration_hours"
                  type="number"
                  required
                  min="0.5"
                  max="1000"
                  step="0.5"
                  value={form.duration_hours}
                  onChange={(e) => setForm({ ...form, duration_hours: e.target.value })}
                  className="h-9 rounded-[6px] tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="training-provider" className="text-xs font-semibold">
                Penyelenggara / Provider <span className="text-danger">*</span>
              </Label>
              <Input
                id="training-provider"
                name="provider"
                type="text"
                required
                maxLength={150}
                value={form.provider}
                onChange={(e) => setForm({ ...form, provider: e.target.value })}
                placeholder="Contoh: WorkBalance Tech Academy"
                className="h-9 rounded-[6px]"
              />
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="training-start-date" className="text-xs font-semibold">
                Tanggal Mulai <span className="text-danger">*</span>
              </Label>
              <DatePicker
                id="training-start-date"
                value={form.start_date}
                onChange={(val) => setForm({ ...form, start_date: val })}
                ariaLabel="Tanggal Mulai"
                className="h-9 rounded-[6px]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="training-end-date" className="text-xs font-semibold">
                Tanggal Selesai <span className="text-danger">*</span>
              </Label>
              <DatePicker
                id="training-end-date"
                value={form.end_date}
                onChange={(val) => setForm({ ...form, end_date: val })}
                ariaLabel="Tanggal Selesai"
                className="h-9 rounded-[6px]"
              />
            </div>
          </div>
        </form>
      </FormSheet>

      {/* Delete Training ConfirmDialog */}
      <ConfirmDialog
        open={Boolean(deletingTraining)}
        onOpenChange={(open) => {
          if (!open && !deleteLoading) setDeletingTraining(null);
        }}
        title="Hapus Program Pelatihan?"
        description={
          deletingTraining ? (
            <>
              Program pelatihan{' '}
              <span className="font-semibold text-foreground">{deletingTraining.title}</span> akan
              dihapus dari katalog.
              {Number(deletingTraining.participations_count || 0) > 0 && (
                <span className="mt-2.5 block rounded-[6px] border border-warning-border bg-warning-subtle px-3.5 py-2.5 text-xs text-warning tabular-nums">
                  Perhatian: Program ini masih memiliki {deletingTraining.participations_count}{' '}
                  peserta terdaftar. Penghapusan akan ditolak sistem untuk menjaga integritas data.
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
