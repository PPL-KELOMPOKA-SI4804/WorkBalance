export const ALL_VALUE = '__all__';

export function clampPercent(val) {
  return Math.min(100, Math.max(0, Number(val ?? 0)));
}
