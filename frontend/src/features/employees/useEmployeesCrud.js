import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { toApiDate } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { employeeService } from '@/services/employeeService';
import {
  employeeToForm,
  emptyEmployeeForm,
  emptyTypeForm,
  typeToForm,
} from './employeeMeta';

export function useEmployeesCrud({
  departments,
  positions,
  employmentTypes,
  loadAllData,
  setDetailEmployee,
  setDetailType,
}) {
  const [employeeSheetOpen, setEmployeeSheetOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [employeeForm, setEmployeeForm] = useState(() => emptyEmployeeForm());
  const [employeeFormError, setEmployeeFormError] = useState('');
  const [employeeFieldErrors, setEmployeeFieldErrors] = useState({});
  const [employeeSubmitting, setEmployeeSubmitting] = useState(false);

  const [deletingEmployee, setDeletingEmployee] = useState(null);
  const [deleteEmployeeLoading, setDeleteEmployeeLoading] = useState(false);

  const [typeSheetOpen, setTypeSheetOpen] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [typeForm, setTypeForm] = useState(() => emptyTypeForm());
  const [typeFormError, setTypeFormError] = useState('');
  const [typeFieldErrors, setTypeFieldErrors] = useState({});
  const [typeSubmitting, setTypeSubmitting] = useState(false);

  const [deletingType, setDeletingType] = useState(null);
  const [deleteTypeLoading, setDeleteTypeLoading] = useState(false);

  const openCreateEmployeeSheet = useCallback(() => {
    setEditingEmployee(null);
    setEmployeeForm(emptyEmployeeForm(departments, positions, employmentTypes));
    setEmployeeFormError('');
    setEmployeeFieldErrors({});
    setEmployeeSheetOpen(true);
  }, [departments, positions, employmentTypes]);

  const openEditEmployeeSheet = useCallback((emp) => {
    setEditingEmployee(emp);
    setEmployeeForm(employeeToForm(emp));
    setEmployeeFormError('');
    setEmployeeFieldErrors({});
    setEmployeeSheetOpen(true);
  }, []);

  const updateEmployeeField = useCallback((field, value) => {
    setEmployeeForm((prev) => ({ ...prev, [field]: value }));
    setEmployeeFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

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

  const openCreateTypeSheet = useCallback(() => {
    setEditingType(null);
    setTypeForm(emptyTypeForm());
    setTypeFormError('');
    setTypeFieldErrors({});
    setTypeSheetOpen(true);
  }, []);

  const openEditTypeSheet = useCallback((typeItem) => {
    setEditingType(typeItem);
    setTypeForm(typeToForm(typeItem));
    setTypeFormError('');
    setTypeFieldErrors({});
    setTypeSheetOpen(true);
  }, []);

  const updateTypeField = useCallback((field, value) => {
    setTypeForm((prev) => ({ ...prev, [field]: value }));
    setTypeFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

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

  return {
    employeeSheetOpen,
    setEmployeeSheetOpen,
    editingEmployee,
    employeeForm,
    updateEmployeeField,
    employeeFormError,
    employeeFieldErrors,
    employeeSubmitting,
    deletingEmployee,
    setDeletingEmployee,
    deleteEmployeeLoading,
    openCreateEmployeeSheet,
    openEditEmployeeSheet,
    handleEmployeeSubmit,
    handleConfirmDeleteEmployee,
    typeSheetOpen,
    setTypeSheetOpen,
    editingType,
    typeForm,
    updateTypeField,
    typeFormError,
    typeFieldErrors,
    typeSubmitting,
    deletingType,
    setDeletingType,
    deleteTypeLoading,
    openCreateTypeSheet,
    openEditTypeSheet,
    handleTypeSubmit,
    handleConfirmDeleteType,
  };
}
