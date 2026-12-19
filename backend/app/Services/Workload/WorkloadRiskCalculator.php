<?php

namespace App\Services\Workload;

use App\Models\LeaveRequest;
use App\Models\Overtime;
use App\Models\TaskAssignment;
use App\Models\WorkLog;
use Illuminate\Support\Collection;

class WorkloadRiskCalculator
{
    public function __construct(private readonly WorkloadRiskPresenter $presenter) {}

    /**
     * Centralized model thresholds and indicator weights (NFR-07 configurable).
     *
     * @return array<string, mixed>
     */
    public function getThresholds(): array
    {
        $defaults = [
            'normal_weekly_hours_threshold' => 40.0,
            'critical_weekly_hours_threshold' => 55.0,
            'max_daily_overtime_hours' => 4.0,
            'max_weekly_overtime_hours' => 18.0,
            'task_load_safe_ratio' => 1.0,
            'task_load_max_ratio' => 1.5,
            'deadline_window_days' => 7,
            'medium_risk_threshold' => 40.0,
            'high_risk_threshold' => 70.0,
            'weights' => [
                'weekly_hours' => 0.25,
                'overtime' => 0.25,
                'task_load' => 0.25,
                'deadline_pressure' => 0.25,
            ],
        ];

        $overrides = config('workbalance.workload_risk', []);

        return is_array($overrides) ? array_replace_recursive($defaults, $overrides) : $defaults;
    }

    /**
     * Deterministic calculation engine enforcing PRD §4.1 & PP No. 35/2021 override rules.
     *
     * @return array<string, mixed>
     */
    public function calculate(EmployeeWorkloadSnapshot $snapshot, WorkloadPeriodContext $context): array
    {
        $thresholds = $context->thresholds;
        $employment = $snapshot->employee->employmentType;
        $workDaysPerWeek = (int) ($employment?->work_days_per_week ?? 5);
        $normalWeeklyHours = (float) ($employment?->normal_weekly_hours ?? (float) $thresholds['normal_weekly_hours_threshold']);
        $normalDailyHours = $workDaysPerWeek >= 6 ? 7.0 : 8.0;

        $hours = $this->calculateWeeklyHours($snapshot->weekLogs, $thresholds);
        $overtime = $this->calculateOvertime($snapshot, $workDaysPerWeek, $normalDailyHours, $thresholds);
        $taskLoad = $this->calculateTaskLoad($snapshot, $context, $normalWeeklyHours);
        $deadline = $this->calculateDeadlinePressure($snapshot->activeAssignments, $context);
        $classification = $this->classifyRisk([
            'weekly_hours_score' => $hours['score'],
            'overtime_score' => $overtime['score'],
            'task_load_score' => $taskLoad['score'],
            'deadline_pressure_score' => $deadline['score'],
            'weekly_hours_total' => $hours['total'],
        ], $overtime, $thresholds);

        $metrics = $this->assembleMetrics([
            'normal_weekly_hours' => $normalWeeklyHours,
            'normal_daily_hours' => $normalDailyHours,
            'work_days_per_week' => $workDaysPerWeek,
            'weekly_hours_total' => $hours['total'],
        ], ['overtime' => $overtime, 'task_load' => $taskLoad, 'deadline' => $deadline]);

        return [
            'weekly_hours_score' => $hours['score'],
            'overtime_score' => $overtime['score'],
            'task_load_score' => $taskLoad['score'],
            'deadline_pressure_score' => $deadline['score'],
            'final_score' => $classification['final_score'],
            'risk_category' => $classification['risk_category'],
            'is_overridden' => $classification['is_overridden'],
            'override_reasons' => $classification['override_reasons'],
            'recommendation_note' => $this->presenter->resolveRecommendationNote([
                'is_overridden' => $classification['is_overridden'],
                'risk_category' => $classification['risk_category'],
                'task_load_score' => $taskLoad['score'],
                'deadline_pressure_score' => $deadline['score'],
                'overdue_count' => $deadline['overdue_count'],
            ]),
            'priority_reason' => $this->presenter->resolvePriorityReason([
                'is_overridden' => $classification['is_overridden'],
                'risk_category' => $classification['risk_category'],
                'weekly_hours_total' => $hours['total'],
                'overtime_hours_total' => $overtime['weekly_hours'],
                'max_daily_overtime_hours' => $overtime['max_daily_hours'],
                'task_load_score' => $taskLoad['score'],
                'overdue_assignments_count' => $deadline['overdue_count'],
                'urgent_assignments_count' => $deadline['urgent_count'],
            ]),
            'metrics' => $metrics,
        ];
    }

    /**
     * @param  Collection<int, WorkLog>  $weekLogs
     * @param  array<string, mixed>  $thresholds
     * @return array{total: float, score: float}
     */
    private function calculateWeeklyHours(Collection $weekLogs, array $thresholds): array
    {
        $safe = (float) $thresholds['normal_weekly_hours_threshold'];
        $critical = (float) $thresholds['critical_weekly_hours_threshold'];
        $total = round((float) $weekLogs->sum('hours_spent'), 2);
        $denominator = max(0.01, $critical - $safe);
        $score = round(min(100.0, max(0.0, (($total - $safe) / $denominator) * 100.0)), 2);

        return ['total' => $total, 'score' => $score];
    }

    /**
     * Calculate overtime indicator (5d=8h / 6d=7h; approved overtimes prioritized over work_logs).
     *
     * @param  array<string, mixed>  $thresholds
     * @return array{score: float, weekly_hours: float, max_daily_hours: float, days_count: int, source: string}
     */
    private function calculateOvertime(
        EmployeeWorkloadSnapshot $snapshot,
        int $workDaysPerWeek,
        float $normalDailyHours,
        array $thresholds
    ): array {
        $hasApproved = $snapshot->approvedOvertimes->isNotEmpty();
        $source = $hasApproved ? 'approved_overtimes' : 'work_logs';
        $dailyTotals = $hasApproved
            ? $snapshot->approvedOvertimes->groupBy(fn (Overtime $ot) => $ot->overtime_date->format('Y-m-d'))
                ->map(fn (Collection $items) => round((float) $items->sum('duration_hours'), 2))
            : $snapshot->weekLogs->groupBy(fn (WorkLog $log) => $log->work_date->format('Y-m-d'))
                ->map(fn (Collection $items) => max(0.0, round((float) $items->sum('hours_spent') - $normalDailyHours, 2)));

        $daysCount = 0;
        $weeklyHours = 0.0;
        $maxDaily = 0.0;
        foreach ($dailyTotals as $dayOt) {
            if ($dayOt > 0.0) {
                $daysCount++;
                $weeklyHours += $dayOt;
                $maxDaily = max($maxDaily, $dayOt);
            }
        }

        $weeklyHours = round($weeklyHours, 2);
        $maxDaily = round($maxDaily, 2);
        $dailyLimit = (float) $thresholds['max_daily_overtime_hours'];
        $weeklyLimit = (float) $thresholds['max_weekly_overtime_hours'];

        if ($maxDaily > $dailyLimit || $weeklyHours > $weeklyLimit) {
            $score = 100.0;
        } else {
            $ratio = $workDaysPerWeek > 0 ? ($daysCount / $workDaysPerWeek) : 0.0;
            $score = round(min(100.0, max(0.0, $ratio * 100.0)), 2);
        }

        return [
            'score' => $score,
            'weekly_hours' => $weeklyHours,
            'max_daily_hours' => $maxDaily,
            'days_count' => $daysCount,
            'source' => $source,
        ];
    }

    /**
     * Calculate task load with approved leave deduction and zero-capacity guard.
     *
     * @return array{score: float, approved_leave_hours: float, available_capacity_hours: float, active_estimated_hours: float, workload_ratio: float|null}
     */
    private function calculateTaskLoad(
        EmployeeWorkloadSnapshot $snapshot,
        WorkloadPeriodContext $context,
        float $normalWeeklyHours
    ): array {
        $approvedLeaveHours = $this->calculateOverlappingLeaveHours($snapshot->approvedLeaves, $context);
        $activeEstimatedHours = round(
            (float) $snapshot->activeAssignments->sum(fn (TaskAssignment $a) => (float) ($a->task?->estimated_hours ?? 0)),
            2
        );
        $availableCapacityHours = round(max(0.0, $normalWeeklyHours - $approvedLeaveHours), 2);

        if ($availableCapacityHours <= 0.0) {
            return [
                'score' => $activeEstimatedHours > 0.0 ? 100.0 : 0.0,
                'approved_leave_hours' => $approvedLeaveHours,
                'available_capacity_hours' => $availableCapacityHours,
                'active_estimated_hours' => $activeEstimatedHours,
                'workload_ratio' => null,
            ];
        }

        $safeRatio = (float) $context->thresholds['task_load_safe_ratio'];
        $maxRatio = (float) $context->thresholds['task_load_max_ratio'];
        $workloadRatio = round($activeEstimatedHours / $availableCapacityHours, 2);
        $denominator = max(0.01, $maxRatio - $safeRatio);
        $score = round(min(100.0, max(0.0, (($workloadRatio - $safeRatio) / $denominator) * 100.0)), 2);

        return [
            'score' => $score,
            'approved_leave_hours' => $approvedLeaveHours,
            'available_capacity_hours' => $availableCapacityHours,
            'active_estimated_hours' => $activeEstimatedHours,
            'workload_ratio' => $workloadRatio,
        ];
    }

    /**
     * @param  Collection<int, LeaveRequest>  $approvedLeaves
     */
    private function calculateOverlappingLeaveHours(Collection $approvedLeaves, WorkloadPeriodContext $context): float
    {
        $approvedLeaveHours = 0.0;
        $weekStartDay = $context->weekStart->copy()->startOfDay();
        $weekEndDay = $context->weekEnd->copy()->startOfDay();

        foreach ($approvedLeaves as $leave) {
            $leaveStart = $leave->start_date->copy()->startOfDay();
            $leaveEnd = $leave->end_date->copy()->startOfDay();
            $totalDays = max(1, $leaveStart->diffInDays($leaveEnd) + 1);
            $overlapStart = $leaveStart->greaterThan($context->weekStart) ? $leaveStart : $weekStartDay;
            $overlapEnd = $leaveEnd->lessThan($context->weekEnd) ? $leaveEnd : $weekEndDay;

            if ($overlapStart->lessThanOrEqualTo($overlapEnd)) {
                $overlapDays = $overlapStart->diffInDays($overlapEnd) + 1;
                $approvedLeaveHours += ((float) $leave->total_hours) * ($overlapDays / $totalDays);
            }
        }

        return round($approvedLeaveHours, 2);
    }

    /**
     * @param  Collection<int, TaskAssignment>  $activeAssignments
     * @return array{score: float, active_count: int, overdue_count: int, due_soon_count: int, urgent_count: int}
     */
    private function calculateDeadlinePressure(Collection $activeAssignments, WorkloadPeriodContext $context): array
    {
        $today = $context->today;
        $soonBoundary = $context->soonBoundary;
        $activeCount = $activeAssignments->count();
        $overdueCount = $activeAssignments->filter(fn (TaskAssignment $a) => $a->deadline->format('Y-m-d') < $today)->count();
        $dueSoonCount = $activeAssignments->filter(function (TaskAssignment $a) use ($today, $soonBoundary): bool {
            $deadlineDate = $a->deadline->format('Y-m-d');

            return $deadlineDate >= $today && $deadlineDate <= $soonBoundary;
        })->count();
        $urgentCount = $overdueCount + $dueSoonCount;

        $score = $activeCount > 0
            ? round(min(100.0, max(0.0, ($urgentCount / $activeCount) * 100.0)), 2)
            : 0.0;

        return [
            'score' => $score,
            'active_count' => $activeCount,
            'overdue_count' => $overdueCount,
            'due_soon_count' => $dueSoonCount,
            'urgent_count' => $urgentCount,
        ];
    }

    /**
     * @param  array<string, float>  $scores
     * @param  array<string, mixed>  $overtime
     * @param  array<string, mixed>  $thresholds
     * @return array{final_score: float, risk_category: string, is_overridden: bool, override_reasons: array<int, string>}
     */
    private function classifyRisk(array $scores, array $overtime, array $thresholds): array
    {
        $weights = $thresholds['weights'];
        $finalScore = round(
            ($scores['weekly_hours_score'] * (float) $weights['weekly_hours'])
            + ($scores['overtime_score'] * (float) $weights['overtime'])
            + ($scores['task_load_score'] * (float) $weights['task_load'])
            + ($scores['deadline_pressure_score'] * (float) $weights['deadline_pressure']),
            2
        );

        $criticalHours = (float) $thresholds['critical_weekly_hours_threshold'];
        $dailyLimit = (float) $thresholds['max_daily_overtime_hours'];
        $weeklyLimit = (float) $thresholds['max_weekly_overtime_hours'];
        $weeklyHoursTotal = $scores['weekly_hours_total'];

        $overrideReasons = [];
        if ($weeklyHoursTotal >= $criticalHours) {
            $overrideReasons[] = "Total jam kerja mingguan ({$weeklyHoursTotal}j) >= batas kritis {$criticalHours} jam/minggu.";
        }
        if ($overtime['max_daily_hours'] > $dailyLimit) {
            $overrideReasons[] = "Lembur harian ({$overtime['max_daily_hours']}j) melampaui batas {$dailyLimit} jam/hari (PP No. 35/2021).";
        }
        if ($overtime['weekly_hours'] > $weeklyLimit) {
            $overrideReasons[] = "Lembur mingguan ({$overtime['weekly_hours']}j) melampaui batas {$weeklyLimit} jam/minggu (PP No. 35/2021).";
        }

        $isOverridden = $overrideReasons !== [];
        $highThreshold = (float) $thresholds['high_risk_threshold'];
        $mediumThreshold = (float) $thresholds['medium_risk_threshold'];

        return [
            'final_score' => $finalScore,
            'risk_category' => ($isOverridden || $finalScore >= $highThreshold) ? 'high' : ($finalScore >= $mediumThreshold ? 'medium' : 'low'),
            'is_overridden' => $isOverridden,
            'override_reasons' => $overrideReasons,
        ];
    }

    /**
     * @param  array<string, int|float>  $schedule
     * @param  array<string, array<string, mixed>>  $components
     * @return array<string, mixed>
     */
    private function assembleMetrics(array $schedule, array $components): array
    {
        $overtime = $components['overtime'];
        $taskLoad = $components['task_load'];
        $deadline = $components['deadline'];

        return [
            'weekly_hours_total' => $schedule['weekly_hours_total'],
            'normal_weekly_hours' => $schedule['normal_weekly_hours'],
            'normal_daily_hours' => $schedule['normal_daily_hours'],
            'work_days_per_week' => $schedule['work_days_per_week'],
            'overtime_hours_total' => $overtime['weekly_hours'],
            'max_daily_overtime_hours' => $overtime['max_daily_hours'],
            'overtime_days_count' => $overtime['days_count'],
            'overtime_source' => $overtime['source'],
            'approved_leave_hours' => $taskLoad['approved_leave_hours'],
            'available_capacity_hours' => $taskLoad['available_capacity_hours'],
            'active_assignments_count' => $deadline['active_count'],
            'active_estimated_hours' => $taskLoad['active_estimated_hours'],
            'workload_ratio' => $taskLoad['workload_ratio'],
            'overdue_assignments_count' => $deadline['overdue_count'],
            'due_soon_assignments_count' => $deadline['due_soon_count'],
            'urgent_assignments_count' => $deadline['urgent_count'],
        ];
    }
}
