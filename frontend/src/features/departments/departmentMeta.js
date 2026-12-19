export const ALL_VALUE = '__all__';
export const NO_MANAGER_VALUE = '__none__';

export function emptyDepartmentForm() {
  return {
    code: '',
    name: '',
    manager_id: '',
    description: '',
  };
}

export function departmentToForm(dept) {
  return {
    code: dept.code || '',
    name: dept.name || '',
    manager_id: dept.manager_id ? String(dept.manager_id) : '',
    description: dept.description || '',
  };
}

export function computeDepartmentStats(allDepartments) {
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
}
