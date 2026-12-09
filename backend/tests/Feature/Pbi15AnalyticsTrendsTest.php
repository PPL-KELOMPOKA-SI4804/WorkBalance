<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Employee;
use App\Models\SurveyResponse;
use App\Models\UserAccount;
use App\Models\WorkloadRisk;
use App\Models\WorkSurvey;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Pbi15AnalyticsTrendsTest extends TestCase
{
    use RefreshDatabase;

    private UserAccount $admin;

    private UserAccount $manager;

    private UserAccount $employee1;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(DatabaseSeeder::class);

        $this->admin = UserAccount::where('email', 'admin@workbalance.id')->firstOrFail();
        $this->manager = UserAccount::where('email', 'manager@workbalance.id')->firstOrFail();
        $this->employee1 = UserAccount::where('email', 'pegawai1@workbalance.id')->firstOrFail();
    }

    public function test_guest_and_employee_cannot_access_analytics_trends(): void
    {
        $this->getJson('/api/v1/analytics/trends')
            ->assertUnauthorized()
            ->assertJsonPath('status', 'error');

        $empToken = $this->issueJwt($this->employee1);
        $this->withToken($empToken)
            ->getJson('/api/v1/analytics/trends')
            ->assertForbidden()
            ->assertJsonPath('status', 'error');
    }

    public function test_manager_and_admin_receive_chronological_monthly_trends_and_period_deltas(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $adminToken = $this->issueJwt($this->admin);

        $res = $this->withToken($managerToken)
            ->getJson('/api/v1/analytics/trends?months=4');

        $res->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.summary.months_count', 4)
            ->assertJsonCount(4, 'data.monthly_trends')
            ->assertJsonCount(3, 'data.department_comparison')
            ->assertJsonStructure([
                'status',
                'message',
                'data' => [
                    'summary' => [
                        'latest_period',
                        'previous_period',
                        'latest_decent_work_score',
                        'previous_decent_work_score',
                        'decent_work_delta',
                        'latest_workload_risk',
                        'previous_workload_risk',
                        'workload_risk_delta',
                    ],
                    'monthly_trends' => [
                        '*' => [
                            'period_month',
                            'decent_work_score',
                            'status_category',
                            'avg_workload_risk_score',
                            'dim_workload_score',
                            'dim_wlb_score',
                            'dim_compensation_score',
                            'dim_safety_score',
                            'dim_voice_score',
                            'dim_competency_score',
                        ],
                    ],
                ],
            ]);

        $trends = $res->json('data.monthly_trends');
        $base = now()->startOfMonth();
        $expectedMonths = [
            $base->copy()->subMonths(3)->format('Y-m'),
            $base->copy()->subMonths(2)->format('Y-m'),
            $base->copy()->subMonths(1)->format('Y-m'),
            $base->format('Y-m'),
        ];

        $this->assertSame($expectedMonths, array_column($trends, 'period_month'));
        // Latest avg = (78.0 + 59.5 + 82.0) / 3 = 73.2; prev = (74.5 + 62.0 + 81.5) / 3 = 72.7; delta = +0.5
        $this->assertEquals(73.2, (float) $res->json('data.summary.latest_decent_work_score'));
        $this->assertEquals(72.7, (float) $res->json('data.summary.previous_decent_work_score'));
        $this->assertEquals(0.5, (float) $res->json('data.summary.decent_work_delta'));

        // Admin also permitted
        $this->withToken($adminToken)
            ->getJson('/api/v1/analytics/trends?months=4')
            ->assertOk()
            ->assertJsonCount(4, 'data.monthly_trends');
    }

    public function test_department_filter_isolates_trends_and_computes_accurate_direction(): void
    {
        $token = $this->issueJwt($this->manager);
        $eng = Department::where('code', 'ENG')->firstOrFail();
        $ops = Department::where('code', 'OPS')->firstOrFail();
        $hrd = Department::where('code', 'HRD')->firstOrFail();

        // ENG improving (68.5 -> 71.0 -> 74.5 -> 78.0)
        $engRes = $this->withToken($token)
            ->getJson("/api/v1/analytics/trends?department_id={$eng->id}&months=4");

        $engRes->assertOk()
            ->assertJsonCount(1, 'data.department_comparison')
            ->assertJsonPath('data.department_comparison.0.code', 'ENG')
            ->assertJsonPath('data.department_comparison.0.trend_direction', 'improving')
            ->assertJsonPath('data.summary.improving_departments_count', 1);

        $this->assertEquals(78.0, (float) $engRes->json('data.department_comparison.0.latest_decent_work_score'));
        $this->assertEquals(74.5, (float) $engRes->json('data.department_comparison.0.previous_decent_work_score'));
        $this->assertEquals(3.5, (float) $engRes->json('data.department_comparison.0.decent_work_delta'));

        // OPS declining (66.0 -> 64.5 -> 62.0 -> 59.5)
        $opsRes = $this->withToken($token)
            ->getJson("/api/v1/analytics/trends?department_id={$ops->id}&months=4");

        $opsRes->assertOk()
            ->assertJsonPath('data.department_comparison.0.code', 'OPS')
            ->assertJsonPath('data.department_comparison.0.trend_direction', 'declining')
            ->assertJsonPath('data.summary.declining_departments_count', 1);

        $this->assertEquals(-2.5, (float) $opsRes->json('data.department_comparison.0.decent_work_delta'));

        // HRD stable (80.0 -> 81.0 -> 81.5 -> 82.0)
        $hrdRes = $this->withToken($token)
            ->getJson("/api/v1/analytics/trends?department_id={$hrd->id}&months=4");

        $hrdRes->assertOk()
            ->assertJsonPath('data.department_comparison.0.code', 'HRD')
            ->assertJsonPath('data.department_comparison.0.trend_direction', 'stable')
            ->assertJsonPath('data.summary.stable_departments_count', 1);

        $this->assertEquals(0.5, (float) $hrdRes->json('data.department_comparison.0.decent_work_delta'));
    }

    public function test_custom_period_from_and_period_to_window_filters_series_accurately(): void
    {
        $token = $this->issueJwt($this->manager);
        $base = now()->startOfMonth();
        $from = $base->copy()->subMonths(2)->format('Y-m');
        $to = $base->format('Y-m');

        $res = $this->withToken($token)
            ->getJson("/api/v1/analytics/trends?period_from={$from}&period_to={$to}");

        $res->assertOk()
            ->assertJsonPath('data.summary.period_from', $from)
            ->assertJsonPath('data.summary.period_to', $to)
            ->assertJsonPath('data.summary.months_count', 3)
            ->assertJsonCount(3, 'data.monthly_trends');
    }

    public function test_weekly_trends_series_returns_persisted_weekly_workload_risks(): void
    {
        $token = $this->issueJwt($this->manager);
        $emp3 = Employee::where('employee_code', 'EMP-003')->firstOrFail();

        $cursor = now()->startOfWeek();
        $fixtures = [
            [3, 40.0, 25.0, 35.0, 20.0, 30.0, 'low'],
            [2, 55.0, 45.0, 50.0, 40.0, 47.5, 'medium'],
            [1, 30.0, 15.0, 25.0, 10.0, 20.0, 'low'],
        ];

        $expectedWeeks = [];
        foreach ($fixtures as [$weeksAgo, $wh, $ot, $tl, $dp, $final, $cat]) {
            $d = $cursor->copy()->subWeeks($weeksAgo);
            $pw = $d->format('o-\WW');
            $expectedWeeks[] = $pw;

            WorkloadRisk::create([
                'employee_id' => $emp3->id,
                'period_week' => $pw,
                'period_month' => $d->format('Y-m'),
                'weekly_hours_score' => $wh,
                'overtime_score' => $ot,
                'task_load_score' => $tl,
                'deadline_pressure_score' => $dp,
                'final_score' => $final,
                'risk_category' => $cat,
                'is_overridden' => false,
            ]);
        }

        sort($expectedWeeks);

        $res = $this->withToken($token)
            ->getJson('/api/v1/analytics/trends?months=4&granularity=weekly');

        $res->assertOk()
            ->assertJsonPath('data.filters.granularity', 'weekly')
            ->assertJsonCount(3, 'data.weekly_trends');

        $weekly = $res->json('data.weekly_trends');
        $this->assertSame($expectedWeeks, array_column($weekly, 'period_week'));
        $this->assertEquals(30.0, (float) $weekly[0]['avg_workload_risk_score']);
        $this->assertEquals(47.5, (float) $weekly[1]['avg_workload_risk_score']);
        $this->assertEquals(20.0, (float) $weekly[2]['avg_workload_risk_score']);
    }

    public function test_nfr02_survey_privacy_guard_blocks_individual_queries_and_never_leaks_comments(): void
    {
        $token = $this->issueJwt($this->manager);
        $emp3 = Employee::where('employee_code', 'EMP-003')->firstOrFail();

        $survey = WorkSurvey::create([
            'title' => 'Survei Privasi NFR-02 Test',
            'period_month' => now()->format('Y-m'),
            'description' => 'Pengujian privasi agregat tren',
            'is_active' => true,
        ]);

        SurveyResponse::create([
            'work_survey_id' => $survey->id,
            'employee_id' => $emp3->id,
            'work_life_balance_score' => 4,
            'workload_perception_score' => 3,
            'comments' => 'RAHASIA_KOMENTAR_INDIVIDU_TEST',
            'submitted_at' => now(),
        ]);

        // Privacy middleware blocks manager query params targeting individual employees
        $this->withToken($token)
            ->getJson("/api/v1/analytics/trends?employee_id={$emp3->id}")
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        $this->withToken($token)
            ->getJson('/api/v1/analytics/trends?include_individual=1')
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        // Normal aggregated request succeeds without exposing raw individual comments
        $res = $this->withToken($token)
            ->getJson('/api/v1/analytics/trends?months=4')
            ->assertOk();

        $body = $res->getContent();
        $this->assertStringNotContainsString('RAHASIA_KOMENTAR_INDIVIDU_TEST', $body);
        $this->assertStringNotContainsString('"comments"', $body);
    }

    public function test_validation_rejects_invalid_period_format_reversed_range_and_out_of_bounds_months(): void
    {
        $token = $this->issueJwt($this->manager);

        $this->withToken($token)
            ->getJson('/api/v1/analytics/trends?period_from=2026/01')
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure(['status', 'message', 'data' => ['errors' => ['period_from']]]);

        $this->withToken($token)
            ->getJson('/api/v1/analytics/trends?period_from=2026-10&period_to=2026-08')
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure(['status', 'message', 'data' => ['errors' => ['period_to']]]);

        $this->withToken($token)
            ->getJson('/api/v1/analytics/trends?months=24')
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure(['status', 'message', 'data' => ['errors' => ['months']]]);
    }

    public function test_empty_historical_window_without_records_returns_zero_safe_metrics(): void
    {
        $token = $this->issueJwt($this->manager);

        $res = $this->withToken($token)
            ->getJson('/api/v1/analytics/trends?period_from=2020-01&period_to=2020-03');

        $res->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.summary.months_count', 3)
            ->assertJsonCount(3, 'data.monthly_trends');

        $this->assertEquals(0.0, (float) $res->json('data.summary.latest_decent_work_score'));
        $this->assertEquals(0.0, (float) $res->json('data.summary.latest_workload_risk'));
    }
}
