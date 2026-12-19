import { toApiDate, toISODateLocal } from '@/lib/format';

export const ALL_VALUE = '__all__';

export const INITIAL_EMPLOYEE_SUMMARY = {
  total: 0,
  active: 0,
  inactive: 0,
  employment_types_count: 0,
};

export function emptyEmployeeForm(departments = [], positions = [], employmentTypes = []) {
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

export function employeeToForm(emp) {
  return {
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
  };
}

export function emptyTypeForm() {
  return {
    name: '',
    work_days_per_week: '5',
    normal_weekly_hours: '40',
  };
}

export function typeToForm(typeItem) {
  return {
    name: typeItem.name || '',
    work_days_per_week: String(typeItem.work_days_per_week || 5),
    normal_weekly_hours: String(typeItem.normal_weekly_hours || 40),
  };
}

export function getDailyOvertimeThreshold(typeItem) {
  if (typeItem?.max_daily_hours !== undefined && typeItem?.max_daily_hours !== null) {
    return Number(typeItem.max_daily_hours);
  }
  return Number(typeItem?.work_days_per_week) === 6 ? 7 : 8;
}
