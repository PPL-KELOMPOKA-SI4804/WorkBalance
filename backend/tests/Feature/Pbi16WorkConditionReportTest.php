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

class Pbi16WorkConditionReportTest extends TestCase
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

    public function test_guest_and_employee_cannot_access_work_condition_reports(): void
    {
        $this->getJson('/api/v1/reports/work-condition')
            ->assertUnauthorized()
            ->assertJsonPath('status', 'error');

        $this->postJson('/api/v1/reports/work-condition', [])
            ->assertUnauthorized()
            ->assertJsonPath('status', 'error');

        $empToken = $this->issueJwt($this->employee1);

        $this->withToken($empToken)
            ->getJson('/api/v1/reports/work-condition')
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        $this->withToken($empToken)
            ->postJson('/api/v1/reports/work-condition', [])
            ->assertForbidden()
            ->assertJsonPath('status', 'error');
    }

    public function test_manager_and_admin_can_preview_json_work_condition_report(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $adminToken = $this->issueJwt($this->admin);
        $currentMonth = now()->format('Y-m');

        $res = $this->withToken($managerToken)
            ->getJson("/api/v1/reports/work-condition?period_month={$currentMonth}");

        $res->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.meta.period_month', $currentMonth)
            ->assertJsonPath('data.executive_summary.departments_count', 3)
            ->assertJsonPath('data.executive_summary.active_employees_count', 5)
            ->assertJsonCount(3, 'data.department_summaries')
            ->assertJsonStructure([
                'status',
                'message',
                'data' => [
                    'meta' => ['report_code', 'title', 'period_month', 'generated_at', 'generated_by', 'scope_label', 'privacy_notice', 'disclaimer'],
                    'executive_summary' => [
                        'avg_decent_work_score',
                        'decent_work_status',
                        'avg_workload_risk_score',
                        'safety_score',
                        'survey_participation_rate',
                        'competency_target_achievement_rate',
                    ],
                    'department_summaries',
                    'safety_summary',
                    'competency_summary',
                    'departments',
                ],
            ]);

        // Seeded current month scores: (78.0 + 59.5 + 82.0) / 3 = 73.2
        $this->assertEquals(73.2, (float) $res->json('data.executive_summary.avg_decent_work_score'));

        $this->withToken($adminToken)
            ->getJson('/api/v1/reports/work-condition')
            ->assertOk()
            ->assertJsonPath('data.meta.generated_by.role', 'admin');
    }

    public function test_manager_can_generate_custom_report_with_post_options_and_notes(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $emp3 = Employee::where('employee_code', 'EMP-003')->firstOrFail();

        WorkloadRisk::create([
            'employee_id' => $emp3->id,
            'period_week' => now()->format('o-\WW'),
            'period_month' => now()->format('Y-m'),
            'weekly_hours_score' => 80,
            'overtime_score' => 60,
            'task_load_score' => 70,
            'deadline_pressure_score' => 70,
            'final_score' => 70,
            'risk_category' => 'high',
            'is_overridden' => false,
        ]);

        $res = $this->withToken($managerToken)
            ->postJson('/api/v1/reports/work-condition', [
                'period_month' => now()->format('Y-m'),
                'include_employee_risks' => false,
                'include_safety_summary' => false,
                'include_competency_summary' => true,
                'notes' => 'Fokus redistribusi Q4',
            ]);

        $res->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.meta.notes', 'Fokus redistribusi Q4')
            ->assertJsonPath('data.workload_risk_highlights', [])
            ->assertJsonPath('data.safety_summary', null);

        $this->assertNotNull($res->json('data.competency_summary'));

        // Re-enable employee risks -> highlights present
        $withRisks = $this->withToken($managerToken)
            ->postJson('/api/v1/reports/work-condition', [
                'include_employee_risks' => true,
            ])
            ->assertOk();

        $this->assertCount(1, $withRisks->json('data.workload_risk_highlights'));
        $this->assertSame('EMP-003', $withRisks->json('data.workload_risk_highlights.0.employee_code'));
    }

    public function test_department_filter_scopes_report_to_single_department(): void
    {
        $token = $this->issueJwt($this->manager);
        $eng = Department::where('code', 'ENG')->firstOrFail();

        $res = $this->withToken($token)
            ->getJson("/api/v1/reports/work-condition?department_id={$eng->id}");

        $res->assertOk()
            ->assertJsonPath('data.executive_summary.departments_count', 1)
            ->assertJsonCount(1, 'data.department_summaries')
            ->assertJsonPath('data.department_summaries.0.code', 'ENG');

        $this->assertStringEndsWith('-ENG', (string) $res->json('data.meta.report_code'));
        $this->assertEquals(78.0, (float) $res->json('data.department_summaries.0.decent_work_score'));
    }

    public function test_manager_can_download_csv_report_via_get_and_post(): void
    {
        $token = $this->issueJwt($this->manager);

        $getRes = $this->withToken($token)
            ->get('/api/v1/reports/work-condition?format=csv');

        $getRes->assertOk();
        $this->assertStringContainsString('text/csv', (string) $getRes->headers->get('content-type'));
        $this->assertStringContainsString(
            'attachment; filename="workbalance-laporan-kondisi-kerja-',
            (string) $getRes->headers->get('content-disposition')
        );

        $csvBody = $getRes->getContent();
        $this->assertStringStartsWith("\xEF\xBB\xBF", $csvBody);
        $this->assertStringContainsString('EVALUASI PER DEPARTEMEN (AGREGAT NFR-02)', $csvBody);
        $this->assertStringContainsString('ENG', $csvBody);
        $this->assertStringContainsString('OPS', $csvBody);
        $this->assertStringContainsString('HRD', $csvBody);

        $postRes = $this->withToken($token)
            ->post('/api/v1/reports/work-condition', [
                'format' => 'csv',
                'notes' => 'Ekspor bulanan otomatis',
            ]);

        $postRes->assertOk();
        $this->assertStringContainsString('Ekspor bulanan otomatis', $postRes->getContent());
    }

    public function test_nfr02_survey_privacy_is_enforced_in_json_and_csv_exports(): void
    {
        $token = $this->issueJwt($this->manager);
        $emp3 = Employee::where('employee_code', 'EMP-003')->firstOrFail();

        $survey = WorkSurvey::create([
            'title' => 'Survei Privasi Laporan NFR-02',
            'period_month' => now()->format('Y-m'),
            'description' => 'Pengujian privasi laporan periodik',
            'is_active' => true,
        ]);

        SurveyResponse::create([
            'work_survey_id' => $survey->id,
            'employee_id' => $emp3->id,
            'work_life_balance_score' => 5,
            'workload_perception_score' => 2,
            'comments' => 'RAHASIA_SURVEI_LAPORAN_TEST',
            'submitted_at' => now(),
        ]);

        // Manager passing individual query params is blocked by SurveyPrivacyGuard -> 403
        $this->withToken($token)
            ->getJson("/api/v1/reports/work-condition?employee_id={$emp3->id}")
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        $this->withToken($token)
            ->getJson('/api/v1/reports/work-condition?include_individual=1')
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        // JSON report aggregates responses without exposing raw individual comments
        $jsonRes = $this->withToken($token)
            ->getJson('/api/v1/reports/work-condition')
            ->assertOk();

        $this->assertSame(1, $jsonRes->json('data.executive_summary.survey_responses_count'));
        $this->assertStringNotContainsString('RAHASIA_SURVEI_LAPORAN_TEST', $jsonRes->getContent());

        // CSV export also never exposes raw individual survey comments
        $csvRes = $this->withToken($token)
            ->post('/api/v1/reports/work-condition', ['format' => 'csv'])
            ->assertOk();

        $this->assertStringNotContainsString('RAHASIA_SURVEI_LAPORAN_TEST', $csvRes->getContent());
    }

    public function test_validation_rejects_invalid_period_month_format_and_overlong_notes(): void
    {
        $token = $this->issueJwt($this->manager);

        $this->withToken($token)
            ->postJson('/api/v1/reports/work-condition', [
                'period_month' => '2026-13',
                'format' => 'xlsx',
                'notes' => str_repeat('a', 1005),
            ])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure([
                'status',
                'message',
                'data' => ['errors' => ['period_month', 'format', 'notes']],
            ]);
    }

    public function test_empty_period_without_data_generates_safe_zero_report(): void
    {
        $token = $this->issueJwt($this->manager);

        $res = $this->withToken($token)
            ->getJson('/api/v1/reports/work-condition?period_month=2020-01');

        $res->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.meta.period_month', '2020-01');

        $this->assertEquals(100.0, (float) $res->json('data.executive_summary.safety_score'));
        $this->assertEquals(100.0, (float) $res->json('data.executive_summary.workplace_issues_resolution_rate'));
        $this->assertEquals(0.0, (float) $res->json('data.executive_summary.avg_decent_work_score'));
    }
}
