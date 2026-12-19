<?php

namespace App\Services\Workload;

use App\Models\Employee;
use App\Models\WorkloadRisk;

class WorkloadRiskPresenter
{
    /**
     * Format persisted WorkloadRisk model + diagnostics into API payload.
     *
     * @param  array<string, mixed>  $diagnostics
     * @return array<string, mixed>
     */
    public function formatRiskPayload(WorkloadRisk $record, Employee $employee, array $diagnostics): array
    {
        $attrs = $record->only([
            'id', 'employee_id', 'period_week', 'period_month',
            'weekly_hours_score', 'overtime_score', 'task_load_score',
            'deadline_pressure_score', 'final_score', 'risk_category', 'is_overridden',
        ]);

        return [
            'id' => $attrs['id'],
            'employee_id' => $attrs['employee_id'],
            'period_week' => $attrs['period_week'],
            'period_month' => $attrs['period_month'],
            'weekly_hours_score' => (float) ($attrs['weekly_hours_score'] ?? 0),
            'overtime_score' => (float) ($attrs['overtime_score'] ?? 0),
            'task_load_score' => (float) ($attrs['task_load_score'] ?? 0),
            'deadline_pressure_score' => (float) ($attrs['deadline_pressure_score'] ?? 0),
            'final_score' => (float) ($attrs['final_score'] ?? 0),
            'risk_category' => $attrs['risk_category'],
            'is_overridden' => (bool) ($attrs['is_overridden'] ?? false),
            'override_reasons' => $diagnostics['override_reasons'],
            'recommendation_note' => $diagnostics['recommendation_note'],
            'metrics' => $diagnostics['metrics'],
            'employee' => $this->formatEmployeeSummary($employee),
            'created_at' => $record->getAttribute('created_at')?->toIso8601String(),
            'updated_at' => $record->getAttribute('updated_at')?->toIso8601String(),
        ];
    }

    /**
     * Format employee priority row for manager dashboard views.
     *
     * @param  array<string, mixed>  $diagnostics
     * @return array<string, mixed>
     */
    public function formatDashboardPriorityRow(Employee $employee, array $diagnostics): array
    {
        $metrics = $diagnostics['metrics'];
        $dept = $employee->department;

        return [
            'employee_id' => $employee->id,
            'employee_code' => $employee->employee_code,
            'full_name' => $employee->full_name,
            'position_title' => $employee->position?->title,
            'department' => $dept ? ['id' => $dept->id, 'code' => $dept->code, 'name' => $dept->name] : null,
            'work_days_per_week' => $metrics['work_days_per_week'],
            'normal_weekly_hours' => $metrics['normal_weekly_hours'],
            'approved_leave_hours' => $metrics['approved_leave_hours'],
            'available_capacity_hours' => $metrics['available_capacity_hours'],
            'weekly_hours_total' => $metrics['weekly_hours_total'],
            'overtime_hours_total' => $metrics['overtime_hours_total'],
            'max_daily_overtime_hours' => $metrics['max_daily_overtime_hours'],
            'overtime_days_count' => $metrics['overtime_days_count'],
            'overtime_source' => $metrics['overtime_source'],
            'active_assignments_count' => $metrics['active_assignments_count'],
            'active_estimated_hours' => $metrics['active_estimated_hours'],
            'workload_ratio' => $metrics['workload_ratio'],
            'overdue_assignments_count' => $metrics['overdue_assignments_count'],
            'due_soon_assignments_count' => $metrics['due_soon_assignments_count'],
            'urgent_assignments_count' => $metrics['urgent_assignments_count'],
            'weekly_hours_score' => $diagnostics['weekly_hours_score'],
            'overtime_score' => $diagnostics['overtime_score'],
            'task_load_score' => $diagnostics['task_load_score'],
            'deadline_pressure_score' => $diagnostics['deadline_pressure_score'],
            'final_score' => $diagnostics['final_score'],
            'risk_category' => $diagnostics['risk_category'],
            'is_overridden' => $diagnostics['is_overridden'],
            'priority_reason' => $diagnostics['priority_reason'],
        ];
    }

    /**
     * @param  array<string, mixed>  $context
     */
    public function resolveRecommendationNote(array $context): string
    {
        if (! empty($context['is_overridden'])) {
            return 'Beban Tinggi (Override PP No. 35/2021). Disarankan redistribusi tugas segera dan pemulihan waktu istirahat.';
        }

        if (($context['risk_category'] ?? '') === 'high') {
            return 'Beban Tinggi. Perlu redistribusi tugas atau penjadwalan ulang tenggat prioritas bersama manajer.';
        }

        if (($context['risk_category'] ?? '') === 'medium') {
            if (($context['overdue_count'] ?? 0) > 0) {
                return 'Perlu Perhatian. Terdapat penugasan melewati tenggat waktu; tinjau kapasitas dan prioritas mingguan.';
            }
            if (($context['task_load_score'] ?? 0.0) >= 50.0 || ($context['deadline_pressure_score'] ?? 0.0) >= 75.0) {
                return 'Perlu Perhatian. Estimasi jam tugas dan tenggat cukup padat; hindari penambahan tugas baru sementara.';
            }

            return 'Perlu Perhatian. Indikator beban kerja berada pada kategori sedang; lakukan pemantauan berkala.';
        }

        return 'Beban Seimbang. Proporsi jam kerja, kapasitas cuti, dan tenggat tugas berada dalam ambang sehat.';
    }

    /**
     * @param  array<string, mixed>  $context
     */
    public function resolvePriorityReason(array $context): string
    {
        if (! empty($context['is_overridden'])) {
            return $this->resolveOverrideReason(
                (float) ($context['weekly_hours_total'] ?? 0.0),
                (float) ($context['max_daily_overtime_hours'] ?? 0.0)
            );
        }

        if (($context['risk_category'] ?? '') === 'high') {
            return 'Kombinasi beban tugas dan tekanan tenggat tinggi. Perlu peninjauan prioritas.';
        }

        $overdueCount = (int) ($context['overdue_assignments_count'] ?? 0);
        if ($overdueCount > 0) {
            return "{$overdueCount} penugasan melewati tenggat waktu. Disarankan sinkronisasi prioritas.";
        }

        if ((float) ($context['task_load_score'] ?? 0.0) >= 50.0) {
            return 'Estimasi jam tugas aktif melebihi kapasitas mingguan. Pantau progres berkala.';
        }

        $urgentCount = (int) ($context['urgent_assignments_count'] ?? 0);
        if ($urgentCount > 0) {
            return "{$urgentCount} penugasan aktif jatuh tempo dalam 7 hari ke depan.";
        }

        if (($context['risk_category'] ?? '') === 'medium') {
            return 'Indikator beban kerja kategori sedang. Lanjutkan pemantauan rutin.';
        }

        return 'Beban kerja dan waktu kerja berada dalam batas seimbang.';
    }

    private function resolveOverrideReason(float $weeklyHours, float $maxDailyOvertime): string
    {
        if ($weeklyHours >= 55.0) {
            return 'Jam kerja minggu ini >= 55 jam (Override PP No. 35/2021). Perlu redistribusi tugas segera.';
        }

        if ($maxDailyOvertime > 4.0) {
            return 'Lembur harian melebihi 4 jam (Override PP No. 35/2021). Perlu penyesuaian beban kerja.';
        }

        return 'Akumulasi lembur mingguan melebihi 18 jam (Override PP No. 35/2021). Perlu pemulihan beban.';
    }

    /**
     * @return array<string, mixed>
     */
    private function formatEmployeeSummary(Employee $employee): array
    {
        $dept = $employee->department;
        $pos = $employee->position;
        $type = $employee->employmentType;

        return [
            'id' => $employee->id,
            'employee_code' => $employee->employee_code,
            'full_name' => $employee->full_name,
            'department' => $dept ? ['id' => $dept->id, 'code' => $dept->code, 'name' => $dept->name] : null,
            'position' => $pos ? ['id' => $pos->id, 'title' => $pos->title] : null,
            'employment_type' => $type ? [
                'id' => $type->id,
                'name' => $type->name,
                'work_days_per_week' => $type->work_days_per_week,
                'normal_weekly_hours' => $type->normal_weekly_hours,
            ] : null,
        ];
    }
}
