import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { ConfirmDialog } from '@/components/workbalance';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { extractApiError } from '@/services/api';
import { positionService } from '@/services/positionService';
import { createPositionColumns } from '@/features/positions/positionColumns';
import PositionDetailSheet from '@/features/positions/PositionDetailSheet';
import PositionFormSheet from '@/features/positions/PositionFormSheet';
import PositionKpiGrid from '@/features/positions/PositionKpiGrid';
import { emptyPositionForm } from '@/features/positions/positionMeta';
import PositionsTableSection from '@/features/positions/PositionsTableSection';

export default function PositionsPage({ readOnly = false }) {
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

  const updateField = useCallback((field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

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

  const columns = useMemo(
    () =>
      createPositionColumns({
        readOnly,
        onEdit: openEditSheet,
        onDelete: setDeletingPosition,
      }),
    [readOnly, openEditSheet]
  );

  return (
    <AppShell
      title={readOnly ? 'Direktori Jabatan' : 'Jabatan'}
      breadcrumb={readOnly ? 'Organisasi' : 'Master Data'}
    >
      <div className="flex flex-col gap-6">
        <PositionKpiGrid loading={loading} hasLoaded={hasLoaded} stats={stats} />

        <PositionsTableSection
          columns={columns}
          positions={positions}
          levelOptions={levelOptions}
          loading={loading}
          errorMsg={errorMsg}
          onRetry={loadAllData}
          search={search}
          onSearchChange={setSearch}
          levelFilter={levelFilter}
          onLevelFilterChange={setLevelFilter}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetFilters}
          readOnly={readOnly}
          onCreate={openCreateSheet}
          onRowClick={openDetailSheet}
        />
      </div>

      <PositionDetailSheet
        position={detailPosition}
        detailLoading={detailLoading}
        detailError={detailError}
        onRetry={() => detailPosition && openDetailSheet(detailPosition)}
        readOnly={readOnly}
        onClose={() => setDetailPosition(null)}
        onEdit={(target) => {
          setDetailPosition(null);
          openEditSheet(target);
        }}
      />

      <PositionFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        editingPosition={editingPosition}
        form={form}
        onFieldChange={updateField}
        formError={formError}
        fieldErrors={fieldErrors}
        submitting={submitting}
        onSubmit={handleSubmit}
      />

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
