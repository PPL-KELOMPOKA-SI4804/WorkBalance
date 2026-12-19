import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AppShell from '@/components/AppShell';
import { useRouteIsActive } from '@/context/WorkspaceShellContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { extractApiError } from '@/services/api';
import { departmentService } from '@/services/departmentService';
import { employeeService } from '@/services/employeeService';
import { positionService } from '@/services/positionService';
import {
  createEmployeeColumns,
  createEmploymentTypeColumns,
} from '@/features/employees/employeeColumns';
import EmployeeDeleteDialogs from '@/features/employees/EmployeeDeleteDialogs';
import EmployeeDetailSheet from '@/features/employees/EmployeeDetailSheet';
import EmployeeFormSheet from '@/features/employees/EmployeeFormSheet';
import EmployeeKpiGrid from '@/features/employees/EmployeeKpiGrid';
import EmployeesTableSection from '@/features/employees/EmployeesTableSection';
import EmploymentTypeDetailSheet from '@/features/employees/EmploymentTypeDetailSheet';
import EmploymentTypeFormSheet from '@/features/employees/EmploymentTypeFormSheet';
import EmploymentTypesTabSection from '@/features/employees/EmploymentTypesTabSection';
import { useEmployeesCrud } from '@/features/employees/useEmployeesCrud';

export default function EmployeesPage({ readOnly = false }) {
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
          employment_types_count: 0,
        }
      );
      setEmploymentTypes(typesRes || []);
      setDepartments(deptRes || []);
      setPositions(posRes || []);
      setHasLoaded(true);
    } catch (err) {
      if (!silent) {
        setErrorMsg(extractApiError(err, 'Gagal memuat data kepegawaian.').message);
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

  const crud = useEmployeesCrud({
    departments,
    positions,
    employmentTypes,
    loadAllData,
    setDetailEmployee,
    setDetailType,
  });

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

  const employeeColumns = useMemo(
    () =>
      createEmployeeColumns({
        readOnly,
        onEdit: crud.openEditEmployeeSheet,
        onDelete: crud.setDeletingEmployee,
      }),
    [readOnly, crud.openEditEmployeeSheet, crud.setDeletingEmployee]
  );

  const typeColumns = useMemo(
    () =>
      createEmploymentTypeColumns({
        readOnly,
        onEdit: crud.openEditTypeSheet,
        onDelete: crud.setDeletingType,
      }),
    [readOnly, crud.openEditTypeSheet, crud.setDeletingType]
  );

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
        <EmployeeKpiGrid loading={loading} hasLoaded={hasLoaded} summary={summary} />

        {activeTab === 'employment-types' ? (
          <EmploymentTypesTabSection
            columns={typeColumns}
            employmentTypes={employmentTypes}
            loading={loading}
            errorMsg={errorMsg}
            onRetry={loadAllData}
            search={typeSearch}
            onSearchChange={setTypeSearch}
            readOnly={readOnly}
            onCreate={crud.openCreateTypeSheet}
            onRowClick={(typeItem) => setDetailType(typeItem)}
          />
        ) : (
          <EmployeesTableSection
            columns={employeeColumns}
            employees={employees}
            departments={departments}
            employmentTypes={employmentTypes}
            loading={loading}
            errorMsg={errorMsg}
            onRetry={loadAllData}
            search={search}
            onSearchChange={setSearch}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            departmentFilter={departmentFilter}
            onDepartmentFilterChange={setDepartmentFilter}
            typeFilter={typeFilter}
            onTypeFilterChange={setTypeFilter}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={resetFilters}
            readOnly={readOnly}
            onCreate={crud.openCreateEmployeeSheet}
            onRowClick={(emp) => setDetailEmployee(emp)}
          />
        )}
      </div>

      <EmployeeDetailSheet
        employee={detailEmployee}
        readOnly={readOnly}
        onClose={() => setDetailEmployee(null)}
        onEdit={(target) => {
          setDetailEmployee(null);
          crud.openEditEmployeeSheet(target);
        }}
      />

      <EmploymentTypeDetailSheet
        employmentType={detailType}
        readOnly={readOnly}
        onClose={() => setDetailType(null)}
        onEdit={(target) => {
          setDetailType(null);
          crud.openEditTypeSheet(target);
        }}
      />

      <EmployeeFormSheet
        open={crud.employeeSheetOpen}
        onOpenChange={crud.setEmployeeSheetOpen}
        editingEmployee={crud.editingEmployee}
        form={crud.employeeForm}
        onFieldChange={crud.updateEmployeeField}
        formError={crud.employeeFormError}
        fieldErrors={crud.employeeFieldErrors}
        submitting={crud.employeeSubmitting}
        onSubmit={crud.handleEmployeeSubmit}
        departments={departments}
        positions={positions}
        employmentTypes={employmentTypes}
      />

      <EmploymentTypeFormSheet
        open={crud.typeSheetOpen}
        onOpenChange={crud.setTypeSheetOpen}
        editingType={crud.editingType}
        form={crud.typeForm}
        onFieldChange={crud.updateTypeField}
        formError={crud.typeFormError}
        fieldErrors={crud.typeFieldErrors}
        submitting={crud.typeSubmitting}
        onSubmit={crud.handleTypeSubmit}
      />

      <EmployeeDeleteDialogs
        deletingEmployee={crud.deletingEmployee}
        deleteEmployeeLoading={crud.deleteEmployeeLoading}
        onCancelEmployeeDelete={() => crud.setDeletingEmployee(null)}
        onConfirmEmployeeDelete={crud.handleConfirmDeleteEmployee}
        deletingType={crud.deletingType}
        deleteTypeLoading={crud.deleteTypeLoading}
        onCancelTypeDelete={() => crud.setDeletingType(null)}
        onConfirmTypeDelete={crud.handleConfirmDeleteType}
      />
    </AppShell>
  );
}
