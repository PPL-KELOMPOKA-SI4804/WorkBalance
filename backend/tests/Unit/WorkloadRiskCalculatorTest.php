<?php

namespace Tests\Unit;

use App\Models\Employee;
use App\Models\EmploymentType;
use App\Models\LeaveRequest;
use App\Models\Overtime;
use App\Models\Task;
use App\Models\TaskAssignment;
use App\Models\WorkLog;
use App\Services\Workload\EmployeeWorkloadSnapshot;
use App\Services\Workload\WorkloadPeriodContext;
use App\Services\Workload\WorkloadRiskCalculator;
use App\Services\Workload\WorkloadRiskPresenter;
use Carbon\Carbon;
use Tests\TestCase;

class WorkloadRiskCalculatorTest extends TestCase
{
    private WorkloadRiskCalculator $calculator;

    protected function setUp(): void
    {
        parent::setUp();
        $this->calculator = new WorkloadRiskCalculator(new WorkloadRiskPresenter());
    }

    public function test_clamps_scores_to_zero_through_hundred_and_respects_employment_type_days(): void
    {
        $weekStart = Carbon::parse('2026-12-07');
        $context = WorkloadPeriodContext::fromDashboardWindow([
            'period_week' => '2026-W50',
            'period_month' => '2026-12',
            'week_start' => $weekStart,
            'week_end' => $weekStart->copy()->endOfWeek(),
        ], $this->calculator->getThresholds());

        $sixDayType = new EmploymentType(['work_days_per_week' => 6, 'normal_weekly_hours' => 42.0]);
        $employee = new Employee(['employee_code' => 'EMP-T1', 'full_name' => 'Six Day Worker']);
        $employee->setRelation('employmentType', $sixDayType);

        // 8h daily on a 6-day schedule (normal 7h/day) yields 1h overtime/day across 2 days (<= limits)
        $workLogs = collect([
            new WorkLog(['work_date' => Carbon::parse('2026-12-07'), 'hours_spent' => 8.0]),
            new WorkLog(['work_date' => Carbon::parse('2026-12-08'), 'hours_spent' => 8.0]),
        ]);

        $result = $this->calculator->calculate(
            new EmployeeWorkloadSnapshot($employee, $workLogs, collect(), collect(), collect()),
            $context
        );

        $this->assertSame(0.0, $result['weekly_hours_score']);
        $this->assertSame(round((2 / 6) * 100, 2), $result['overtime_score']);
        $this->assertSame('work_logs', $result['metrics']['overtime_source']);
        $this->assertSame(7.0, $result['metrics']['normal_daily_hours']);
        $this->assertSame('low', $result['risk_category']);
        $this->assertFalse($result['is_overridden']);
    }

    public function test_approved_overtime_takes_priority_over_work_log_overtime_fallback(): void
    {
        $weekStart = Carbon::parse('2026-12-07');
        $context = WorkloadPeriodContext::fromDashboardWindow([
            'period_week' => '2026-W50',
            'period_month' => '2026-12',
            'week_start' => $weekStart,
            'week_end' => $weekStart->copy()->endOfWeek(),
        ], $this->calculator->getThresholds());

        $employee = $this->makeFiveDayEmployee();
        $workLogs = collect([new WorkLog(['work_date' => $weekStart, 'hours_spent' => 11.0])]);
        $approvedOvertimes = collect([new Overtime(['overtime_date' => $weekStart, 'duration_hours' => 1.5])]);

        $result = $this->calculator->calculate(
            new EmployeeWorkloadSnapshot($employee, $workLogs, $approvedOvertimes, collect(), collect()),
            $context
        );

        $this->assertSame('approved_overtimes', $result['metrics']['overtime_source']);
        $this->assertSame(1.5, $result['metrics']['overtime_hours_total']);
        $this->assertSame(20.0, $result['overtime_score']);
    }

    public function test_zero_available_capacity_from_full_week_leave_avoids_division_by_zero(): void
    {
        $weekStart = Carbon::parse('2026-12-07');
        $weekEnd = $weekStart->copy()->endOfWeek();
        $context = WorkloadPeriodContext::fromDashboardWindow([
            'period_week' => '2026-W50',
            'period_month' => '2026-12',
            'week_start' => $weekStart,
            'week_end' => $weekEnd,
        ], $this->calculator->getThresholds());

        $employee = $this->makeFiveDayEmployee();
        $leave = collect([
            new LeaveRequest(['start_date' => $weekStart, 'end_date' => $weekEnd, 'total_hours' => 40.0]),
        ]);

        $noTasksResult = $this->calculator->calculate(
            new EmployeeWorkloadSnapshot($employee, collect(), collect(), $leave, collect()),
            $context
        );
        $this->assertSame(0.0, $noTasksResult['metrics']['available_capacity_hours']);
        $this->assertSame(0.0, $noTasksResult['task_load_score']);
        $this->assertNull($noTasksResult['metrics']['workload_ratio']);

        $task = new Task(['estimated_hours' => 12.0]);
        $assignment = new TaskAssignment(['deadline' => $weekEnd->copy()->addDays(20)]);
        $assignment->setRelation('task', $task);

        $withTasksResult = $this->calculator->calculate(
            new EmployeeWorkloadSnapshot($employee, collect(), collect(), $leave, collect([$assignment])),
            $context
        );
        $this->assertSame(100.0, $withTasksResult['task_load_score']);
        $this->assertNull($withTasksResult['metrics']['workload_ratio']);
    }

    public function test_pp_35_2021_override_triggers_high_risk_on_any_statutory_breach(): void
    {
        $weekStart = Carbon::parse('2026-12-07');
        $context = WorkloadPeriodContext::fromDashboardWindow([
            'period_week' => '2026-W50',
            'period_month' => '2026-12',
            'week_start' => $weekStart,
            'week_end' => $weekStart->copy()->endOfWeek(),
        ], $this->calculator->getThresholds());
        $employee = $this->makeFiveDayEmployee();

        // Single day with 5h approved overtime -> daily_overtime > 4 triggers override even when arithmetic average < 70
        $overtimes = collect([new Overtime(['overtime_date' => $weekStart, 'duration_hours' => 5.0])]);
        $dailyBreach = $this->calculator->calculate(
            new EmployeeWorkloadSnapshot($employee, collect(), $overtimes, collect(), collect()),
            $context
        );
        $this->assertTrue($dailyBreach['is_overridden']);
        $this->assertSame('high', $dailyBreach['risk_category']);
        $this->assertLessThan(70.0, $dailyBreach['final_score']);
    }

    private function makeFiveDayEmployee(): Employee
    {
        $type = new EmploymentType(['work_days_per_week' => 5, 'normal_weekly_hours' => 40.0]);
        $employee = new Employee(['employee_code' => 'EMP-UNIT', 'full_name' => 'Five Day Worker']);
        $employee->setRelation('employmentType', $type);

        return $employee;
    }
}
