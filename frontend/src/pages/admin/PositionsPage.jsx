import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  Edit3,
  Layers,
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
import { extractApiError } from '@/services/api';
import { positionService } from '@/services/positionService';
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
const COMMON_LEVELS = ['Intern', 'Staff', 'Senior', 'Lead', 'Manager', 'Administrator'];

function getLevelTone(level = '') {
  const normalized = String(level).trim().toLowerCase();
  if (['manager', 'administrator', 'director', 'executive'].includes(normalized)) {
    return 'info';
  }
  if (['senior', 'lead'].includes(normalized)) {
    return 'success';
  }
  if (normalized === 'intern') {
    return 'warning';
  }
  return 'neutral';
}

function emptyPositionForm() {
  return {
    title: '',
    level: '',
    description: '',
  };
}

export default function PositionsPage({ readOnly = false }) {
  const shouldReduceMotion = useReducedMotion();

  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [positions, setPositions] = useState([]);
  const [allPositions, setAllPositions] = useState([]);

  // Filters
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [levelFilter, setLevelFilter] = useState('');

  // Detail Slide-Over Sheet State
  const [detailPosition, setDetailPosition] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  // Create/Edit Slide-Over Sheet State
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingPosition, setEditingPosition] = useState(null);
  const [form, setForm] = useState(emptyPositionForm());
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Delete Confirmation Dialog State
  const [deletingPosition, setDeletingPosition] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAllData = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    const hasFilters = Boolean(debouncedSearch.trim() || levelFilter);

    try {
      const [filteredPositions, unfilteredPositions] = await Promise.all([
        positionService.getPositions({
          search: debouncedSearch.trim(),
          level: levelFilter,
        }),
        hasFilters ? positionService.getPositions() : Promise.resolve(null),
      ]);

      const list = filteredPositions || [];
      setPositions(list);
      setAllPositions(unfilteredPositions || list);
      setHasLoaded(true);
    } catch (err) {
      if (!silent) {
        setErrorMsg(extractApiError(err, 'Gagal memuat data jabatan organisasi.').message);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [debouncedSearch, levelFilter]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }));

  const hasActiveFilters = useMemo(
    () => Boolean(search.trim() || levelFilter),
    [search, levelFilter]
  );

  const resetFilters = () => {
    setSearch('');
    setLevelFilter('');
  };

  const levelOptions = useMemo(() => {
    const unique = new Set(
      allPositions
        .map((pos) => String(pos.level || '').trim())
        .filter(Boolean)
    );
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [allPositions]);

  const stats = useMemo(() => {
    const totalPositions = allPositions.length;
    const usedPositions = allPositions.filter((pos) => Number(pos.employees_count || 0) > 0).length;
    const unusedPositions = totalPositions - usedPositions;
    const totalEmployees = allPositions.reduce(
      (sum, pos) => sum + Number(pos.employees_count || 0),
      0
    );

    return {
      totalPositions,
      usedPositions,
      unusedPositions,
      totalEmployees,
      uniqueLevelsCount: levelOptions.length,
    };
  }, [allPositions, levelOptions]);

  const openDetailSheet = useCallback(async (pos) => {
    setDetailPosition(pos);
    setDetailLoading(true);
    setDetailError('');
    try {
      const fullDetail = await positionService.getPosition(pos.id);
      if (fullDetail) {
        setDetailPosition(fullDetail);
      }
    } catch (err) {
      setDetailError(extractApiError(err, 'Gagal memuat daftar pegawai pada jabatan ini.').message);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openCreateSheet = useCallback(() => {
    setEditingPosition(null);
    setForm(emptyPositionForm());
    setFormError('');
    setFieldErrors({});
    setSheetOpen(true);
  }, []);

  const openEditSheet = useCallback((pos) => {
    setEditingPosition(pos);
    setForm({
      title: pos.title || '',
      level: pos.level || '',
      description: pos.description || '',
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
    const trimmedTitle = form.title.trim();
    const trimmedLevel = form.level.trim();
    const trimmedDescription = form.description.trim();

    if (!trimmedTitle) {
      nextFieldErrors.title = 'Nama jabatan wajib diisi.';
    }
    if (!trimmedLevel) {
      nextFieldErrors.level = 'Level jabatan wajib diisi.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setFormError('Periksa kembali isian formulir yang ditandai.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    const payload = {
      title: trimmedTitle,
      level: trimmedLevel,
      description: trimmedDescription || null,
    };

    try {
      if (editingPosition) {
        const res = await positionService.updatePosition(editingPosition.id, payload);
        toast.success(res.message || 'Data jabatan berhasil diperbarui.');
      } else {
        const res = await positionService.createPosition(payload);
        toast.success(res.message || 'Data jabatan berhasil ditambahkan.');
      }
      setSheetOpen(false);
      markWorkspaceMutated('positions');
      await loadAllData({ silent: true });
    } catch (err) {
      const apiErr = extractApiError(err, 'Gagal menyimpan data jabatan.');
      setFormError(apiErr.message);
      setFieldErrors(apiErr.errors || {});
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingPosition) return;
    setDeleteLoading(true);

    try {
      const targetId = deletingPosition.id;
      const res = await positionService.deletePosition(targetId);
      toast.success(res.message || 'Data jabatan berhasil dihapus.');
      setDeletingPosition(null);
      setDetailPosition((prev) => (prev?.id === targetId ? null : prev));
      markWorkspaceMutated('positions');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Jabatan tidak dapat dihapus.').message);
      setDeletingPosition(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const columns = useMemo(() => {
    const baseColumns = [
      {
        accessorKey: 'title',
        header: 'Nama Jabatan',
        size: 240,
        minSize: 150,
        maxSize: 420,
        cell: ({ row }) => (
          <div className="flex min-w-0 items-center gap-2" title={row.original.title}>
            <IssueKeyChip prefix="POS" id={row.original.id} size="sm" />
            <span className="min-w-0 truncate text-sm font-medium text-foreground">
              {row.original.title}
            </span>
          </div>
        ),
      },
      {
        accessorKey: 'level',
        header: 'Level',
        size: 145,
        minSize: 105,
        maxSize: 220,
        cell: ({ row }) => {
          const level = row.original.level;
          if (!level) {
            return <span className="block truncate text-sm text-muted-foreground">-</span>;
          }
          return (
            <StatusBadge
              tone={getLevelTone(level)}
              label={level}
              showDot={false}
              className="max-w-full truncate"
            />
          );
        },
      },
      {
        accessorFn: (row) => row.description || '',
        id: 'description',
        header: 'Deskripsi',
        size: 320,
        minSize: 160,
        maxSize: 560,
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
        size: 140,
        minSize: 100,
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
          const pos = row.original;
          const inUse = Number(pos.employees_count || 0) > 0;
          return (
            <RowActionsMenu
              ariaLabel={`Aksi untuk ${pos.title}`}
              items={[
                {
                  key: 'edit',
                  label: 'Ubah',
                  icon: Edit3,
                  onSelect: () => openEditSheet(pos),
                },
                { type: 'separator' },
                {
                  key: 'delete',
                  label: 'Hapus',
                  icon: Trash2,
                  variant: 'destructive',
                  title: inUse
                    ? 'Masih digunakan oleh pegawai (penghapusan ditolak sistem)'
                    : 'Hapus Jabatan',
                  onSelect: () => setDeletingPosition(pos),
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
      title={readOnly ? 'Daftar Jabatan' : 'Jabatan'}
      breadcrumb={readOnly ? 'Tim' : 'Master Data'}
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
              label="Total Jabatan"
              value={stats.totalPositions}
              unit="jabatan"
              icon={Briefcase}
              hint="Katalog struktur posisi"
            />

            <KpiStatCard
              label="Jabatan Terisi"
              value={stats.usedPositions}
              unit={`/ ${stats.totalPositions}`}
              icon={UserCheck}
              status={
                stats.totalPositions > 0 && stats.unusedPositions === 0 ? 'active' : 'pending'
              }
              statusLabel={
                stats.totalPositions > 0 && stats.unusedPositions === 0
                  ? 'Terisi penuh'
                  : `${stats.unusedPositions} belum terisi`
              }
            />

            <KpiStatCard
              label="Pegawai Terpetakan"
              value={stats.totalEmployees}
              unit="pegawai"
              icon={Users}
              hint="Seluruh jabatan"
            />

            <KpiStatCard
              label="Variasi Level"
              value={stats.uniqueLevelsCount}
              unit="level"
              icon={Layers}
              hint="Jenjang organisasi"
            />
          </section>
        )}

        {/* Row 2: Positions DataTable */}
        <DataTable
          title="Jabatan"
          countLabel="jabatan"
          columns={columns}
          data={positions}
          loading={loading}
          error={errorMsg}
          onRetry={loadAllData}
          searchable
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Cari jabatan, level, atau deskripsi..."
          pageSize={10}
          onRowClick={openDetailSheet}
          emptyTitle={
            hasActiveFilters
              ? 'Tidak ada jabatan yang sesuai filter'
              : 'Belum ada data jabatan'
          }
          emptyDescription={
            hasActiveFilters
              ? 'Coba ubah kata kunci pencarian atau setel ulang filter yang aktif.'
              : 'Tambahkan daftar posisi atau jabatan untuk memetakan peran pegawai dalam organisasi.'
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
                  Tambah Jabatan
                </Button>
              )}
            </div>
          }
          filterSlot={
            <div className="flex flex-wrap items-center gap-2">
              <Select
                name="filter_level"
                value={levelFilter || ALL_VALUE}
                onValueChange={(val) => setLevelFilter(val === ALL_VALUE ? '' : val)}
              >
                <SelectTrigger
                  id="pos-filter-level"
                  className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
                  aria-label="Filter Level Jabatan"
                >
                  <SelectValue placeholder="Semua Level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={ALL_VALUE}>Semua Level</SelectItem>
                    {levelOptions.map((lvl) => (
                      <SelectItem key={lvl} value={lvl}>
                        {lvl}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>

              <AnimatePresence initial={false}>
                {hasActiveFilters && (
                  <motion.div
                    key="pos-reset-filter"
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
                Tambah Jabatan
              </Button>
            ) : undefined
          }
        />
      </div>

      {/* Detail Position Slide-Over FormSheet */}
      <FormSheet
        open={Boolean(detailPosition)}
        onOpenChange={(open) => {
          if (!open) setDetailPosition(null);
        }}
        title="Detail Jabatan"
        description={
          detailPosition
            ? `Informasi posisi dan daftar pegawai pada jabatan ${detailPosition.title}.`
            : undefined
        }
        headerBadge={
          detailPosition && (
            <>
              <IssueKeyChip prefix="POS" id={detailPosition.id} />
              {detailPosition.level && (
                <StatusBadge
                  tone={getLevelTone(detailPosition.level)}
                  label={detailPosition.level}
                  showDot={false}
                />
              )}
              <StatusBadge
                tone={Number(detailPosition.employees_count || 0) > 0 ? 'info' : 'neutral'}
                label={
                  Number(detailPosition.employees_count || 0) > 0
                    ? 'Aktif Direferensikan'
                    : 'Belum Digunakan'
                }
              />
            </>
          )
        }
        metaTitle="Detail Jabatan"
        metaPanel={
          detailPosition && (
            <dl className="flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Level Jabatan</dt>
                <dd>
                  {detailPosition.level ? (
                    <StatusBadge
                      tone={getLevelTone(detailPosition.level)}
                      label={detailPosition.level}
                      showDot={false}
                    />
                  ) : (
                    <span className="font-medium text-foreground">-</span>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Jumlah Pegawai</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {Number(detailPosition.employees_count || 0)} pegawai
                  {detailPosition.active_employees_count != null
                    ? ` (${Number(detailPosition.active_employees_count)} aktif)`
                    : ''}
                </dd>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Dibuat Pada</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {formatDate(detailPosition.created_at)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Diperbarui Pada</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {formatDate(detailPosition.updated_at)}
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
              onClick={() => setDetailPosition(null)}
            >
              Tutup
            </Button>
            {!readOnly && detailPosition && (
              <Button
                type="button"
                variant="default"
                onClick={() => {
                  const target = detailPosition;
                  setDetailPosition(null);
                  openEditSheet(target);
                }}
              >
                <Edit3 data-icon="inline-start" className="size-4" />
                Ubah Jabatan
              </Button>
            )}
          </>
        }
      >
        {detailPosition && (
          <div className="flex flex-col gap-5">
            <h4 className="font-heading text-base font-bold tracking-[-0.02em] text-foreground">
              {detailPosition.title}
            </h4>

            <div className="flex flex-col gap-2">
              <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Deskripsi Tanggung Jawab
              </h5>
              <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed text-muted-foreground">
                {detailPosition.description || 'Belum ada deskripsi jabatan.'}
              </p>
            </div>

            <AssignedEmployeesList
              title="Pegawai Pada Jabatan Ini"
              employees={detailPosition.employees}
              loading={detailLoading}
              error={detailError}
              onRetry={() => openDetailSheet(detailPosition)}
              emptyText="Belum ada pegawai yang terdaftar dengan jabatan ini."
              getSecondaryText={(emp) => emp.department?.name || ''}
            />
          </div>
        )}
      </FormSheet>

      {/* Create / Edit Position Slide-Over FormSheet */}
      <FormSheet
        open={sheetOpen}
        onOpenChange={(open) => {
          if (!submitting) setSheetOpen(open);
        }}
        title={editingPosition ? 'Ubah Jabatan' : 'Tambah Jabatan'}
        description={
          editingPosition
            ? `Perbarui informasi nama jabatan, level, atau deskripsi untuk ${editingPosition.title}.`
            : 'Tambahkan posisi atau jabatan baru ke struktur organisasi.'
        }
        headerBadge={
          editingPosition ? <IssueKeyChip prefix="POS" id={editingPosition.id} /> : undefined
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
              form="position-form"
              disabled={submitting}
            >
              {submitting && <Spinner data-icon="inline-start" />}
              {submitting
                ? 'Menyimpan...'
                : editingPosition
                  ? 'Simpan Perubahan'
                  : 'Simpan Jabatan'}
            </Button>
          </>
        }
      >
        <form id="position-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
          <AnimatePresence initial={false}>
            {formError && (
              <motion.div
                key="position-form-error"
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
              <Label htmlFor="pos-title" className="text-xs font-semibold">
                Nama Jabatan <span className="text-danger">*</span>
              </Label>
              <Input
                id="pos-title"
                name="title"
                type="text"
                required
                maxLength={150}
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="Contoh: Senior Software Engineer"
                aria-invalid={Boolean(fieldErrors.title)}
                aria-describedby={fieldErrors.title ? 'pos-title-error' : undefined}
                className="h-9 rounded-[6px]"
              />
              {fieldErrors.title && (
                <p id="pos-title-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.title}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="pos-level" className="text-xs font-semibold">
                Level Jabatan <span className="text-danger">*</span>
              </Label>
              <Input
                id="pos-level"
                name="level"
                type="text"
                required
                maxLength={50}
                value={form.level}
                onChange={(e) => updateField('level', e.target.value)}
                placeholder="Contoh: Staff, Senior, Lead, Manager"
                aria-invalid={Boolean(fieldErrors.level)}
                aria-describedby={fieldErrors.level ? 'pos-level-error' : undefined}
                className="h-9 rounded-[6px]"
              />
              {fieldErrors.level && (
                <p id="pos-level-error" role="alert" className="text-xs text-danger">
                  {fieldErrors.level}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Pilihan cepat level jabatan">
                {COMMON_LEVELS.map((preset) => {
                  const selected = form.level.trim().toLowerCase() === preset.toLowerCase();
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => updateField('level', preset)}
                      className={`rounded-[6px] border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-info-border bg-info-subtle text-info'
                          : 'border-border bg-muted text-muted-foreground hover:border-hover-border hover:bg-hover-surface hover:text-foreground'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <Separator />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pos-description" className="text-xs font-semibold">
              Deskripsi Tanggung Jawab (Opsional)
            </Label>
            <Textarea
              id="pos-description"
              name="description"
              rows={3}
              maxLength={1000}
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Ringkasan ruang lingkup peran dan tanggung jawab jabatan..."
              aria-invalid={Boolean(fieldErrors.description)}
              aria-describedby={fieldErrors.description ? 'pos-description-error' : undefined}
              className="rounded-[6px]"
            />
            {fieldErrors.description && (
              <p id="pos-description-error" role="alert" className="text-xs text-danger">
                {fieldErrors.description}
              </p>
            )}
          </div>
        </form>
      </FormSheet>

      {/* Delete Position ConfirmDialog */}
      <ConfirmDialog
        open={Boolean(deletingPosition)}
        onOpenChange={(open) => {
          if (!open && !deleteLoading) setDeletingPosition(null);
        }}
        title="Hapus Jabatan?"
        description={
          deletingPosition ? (
            <>
              Anda akan menghapus jabatan{' '}
              <span className="font-semibold text-foreground">{deletingPosition.title}</span> (
              <span className="font-medium text-foreground">{deletingPosition.level}</span>).
              {Number(deletingPosition.employees_count || 0) > 0 && (
                <span className="mt-2.5 block rounded-[6px] border border-warning-border bg-warning-subtle px-3.5 py-2.5 text-xs text-warning tabular-nums">
                  Perhatian: Jabatan ini masih digunakan oleh{' '}
                  {deletingPosition.employees_count} pegawai. Sistem akan menolak penghapusan
                  untuk menjaga integritas data.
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
