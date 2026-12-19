export const ALL_VALUE = '__all__';

export const COMMON_LEVELS = [
  'Intern',
  'Staff',
  'Senior',
  'Lead',
  'Manager',
  'Administrator',
];

export function getLevelTone(level = '') {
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

export function emptyPositionForm() {
  return {
    title: '',
    level: '',
    description: '',
  };
}

export function positionToForm(pos) {
  return {
    title: pos.title || '',
    level: pos.level || '',
    description: pos.description || '',
  };
}

export function computeLevelOptions(allPositions) {
  const unique = new Set(
    allPositions
      .map((pos) => String(pos.level || '').trim())
      .filter(Boolean)
  );
  return Array.from(unique).sort((a, b) => a.localeCompare(b));
}

export function computePositionStats(allPositions, levelOptions) {
  const totalPositions = allPositions.length;
  const usedPositions = allPositions.filter(
    (pos) => Number(pos.employees_count || 0) > 0
  ).length;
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
}
