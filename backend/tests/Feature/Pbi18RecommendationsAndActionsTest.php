<?php

namespace Tests\Feature;

use App\Models\ActionUpdate;
use App\Models\Competency;
use App\Models\DecentWorkScore;
use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeCompetency;
use App\Models\EmploymentType;
use App\Models\ImprovementAction;
use App\Models\Position;
use App\Models\Recommendation;
use App\Models\Training;
use App\Models\UserAccount;
use App\Models\WorkloadRisk;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Pbi18RecommendationsAndActionsTest extends TestCase
{
    use RefreshDatabase;

    private UserAccount $admin;

    private UserAccount $manager;

    private UserAccount $employee1;

    private Position $position;

    private EmploymentType $employmentType;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(DatabaseSeeder::class);

        $this->admin = UserAccount::where('email', 'admin@workbalance.id')->firstOrFail();
        $this->manager = UserAccount::where('email', 'manager@workbalance.id')->firstOrFail();
        $this->employee1 = UserAccount::where('email', 'pegawai1@workbalance.id')->firstOrFail();
        $this->position = Position::firstOrFail();
        $this->employmentType = EmploymentType::firstOrFail();
    }

    public function test_guest_and_employee_cannot_access_recommendations_and_improvement_actions(): void
    {
        $this->getJson('/api/v1/recommendations')
            ->assertUnauthorized()
            ->assertJsonPath('status', 'error');

        $this->postJson('/api/v1/recommendations', [])
            ->assertUnauthorized()
            ->assertJsonPath('status', 'error');

        $this->getJson('/api/v1/improvement-actions')
            ->assertUnauthorized()
            ->assertJsonPath('status', 'error');

        $this->postJson('/api/v1/improvement-actions', [])
            ->assertUnauthorized()
            ->assertJsonPath('status', 'error');

        $empToken = $this->issueJwt($this->employee1);

        $this->withToken($empToken)
            ->getJson('/api/v1/recommendations')
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        $this->withToken($empToken)
            ->postJson('/api/v1/recommendations', [])
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        $this->withToken($empToken)
            ->getJson('/api/v1/improvement-actions')
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        $this->withToken($empToken)
            ->postJson('/api/v1/improvement-actions', [])
            ->assertForbidden()
            ->assertJsonPath('status', 'error');
    }

    public function test_recommendation_engine_triggers_all_three_deterministic_rules_and_preserves_adoption(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $period = '2028-07';

        $dept = Department::create([
            'name' => 'Operasional Evaluasi',
            'code' => 'ACT-DET',
            'description' => 'Isolated department for rule-based recommendation verification',
        ]);

        $empOver = $this->createEmployee($dept, 'EMP-ACTOV', 'Pegawai Beban Tinggi');
        $empGap = $this->createEmployee($dept, 'EMP-ACTGP', 'Pegawai Gap Kompetensi');

        // Trigger 1: Workload Risk high + override PP 35/2021 -> priority critical
        WorkloadRisk::create([
            'employee_id' => $empOver->id,
            'period_week' => '2028-W28',
            'period_month' => $period,
            'weekly_hours_score' => 82.0,
            'overtime_score' => 85.0,
            'task_load_score' => 75.0,
            'deadline_pressure_score' => 70.0,
            'final_score' => 78.0,
            'risk_category' => 'high',
            'is_overridden' => true,
        ]);

        // Trigger 2: Decent Work lowest dimension < critical threshold (50) -> priority critical
        DecentWorkScore::create([
            'department_id' => $dept->id,
            'period_month' => $period,
            'dim_workload_score' => 82.0,
            'dim_wlb_score' => 82.0,
            'dim_compensation_score' => 82.0,
            'dim_safety_score' => 42.0,
            'dim_voice_score' => 82.0,
            'dim_competency_score' => 82.0,
            'final_score' => 75.33,
            'status_category' => 'good',
        ]);

        // Trigger 3: Competency gap >= 2 -> matched with Training -> priority high
        Training::create([
            'title' => 'Sertifikasi K3 Lanjutan',
            'category' => 'Keselamatan K3',
            'provider' => 'Pusat K3 Nasional',
            'duration_hours' => 16,
            'start_date' => '2028-07-05',
            'end_date' => '2028-07-06',
        ]);

        $competency = Competency::create([
            'name' => 'Audit K3',
            'category' => 'Keselamatan K3',
            'description' => 'Audit kepatuhan keselamatan kerja',
        ]);

        EmployeeCompetency::create([
            'employee_id' => $empGap->id,
            'competency_id' => $competency->id,
            'current_level' => 1,
            'target_level' => 4,
            'last_assessed_at' => '2028-07-01 09:00:00',
        ]);

        $res = $this->withToken($managerToken)
            ->postJson('/api/v1/recommendations', [
                'period' => $period,
                'department_id' => $dept->id,
            ])
            ->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.generated_count', 3)
            ->assertJsonPath('data.summary.total', 3)
            ->assertJsonPath('data.summary.by_trigger.workload_risk_high', 1)
            ->assertJsonPath('data.summary.by_trigger.decent_work_lowest_dimension', 1)
            ->assertJsonPath('data.summary.by_trigger.competency_gap', 1);

        $rows = collect($res->json('data.recommendations'));

        $workloadRec = $rows->firstWhere('trigger_source', 'workload_risk_high');
        $this->assertNotNull($workloadRec);
        $this->assertSame('employee', $workloadRec['target_type']);
        $this->assertSame('critical', $workloadRec['priority']);

        $dwRec = $rows->firstWhere('trigger_source', 'decent_work_lowest_dimension');
        $this->assertNotNull($dwRec);
        $this->assertSame('department', $dwRec['target_type']);
        $this->assertSame('critical', $dwRec['priority']);
        $this->assertStringContainsString('Keselamatan Kerja (K3)', $dwRec['title']);

        $compRec = $rows->firstWhere('trigger_source', 'competency_gap');
        $this->assertNotNull($compRec);
        $this->assertSame('employee', $compRec['target_type']);
        $this->assertSame('high', $compRec['priority']);
        $this->assertStringContainsString('Sertifikasi K3 Lanjutan', $compRec['suggested_action']);

        // Mark first recommendation as adopted, then regenerate -> must preserve is_adopted = true
        Recommendation::where('id', $workloadRec['id'])->update(['is_adopted' => true]);

        $regen = $this->withToken($managerToken)
            ->postJson('/api/v1/recommendations', [
                'period' => $period,
                'department_id' => $dept->id,
            ])
            ->assertOk()
            ->assertJsonPath('data.generated_count', 0)
            ->assertJsonPath('data.updated_count', 3);

        $reloadedWorkload = collect($regen->json('data.recommendations'))->firstWhere('id', $workloadRec['id']);
        $this->assertTrue($reloadedWorkload['is_adopted']);
    }

    public function test_nfr07_dynamic_recommendation_thresholds_govern_trigger_and_priority(): void
    {
        $adminToken = $this->issueJwt($this->admin);

        $dept = Department::create([
            'name' => 'Konfigurasi Rekomendasi',
            'code' => 'CFG-REC',
        ]);

        DecentWorkScore::create([
            'department_id' => $dept->id,
            'period_month' => '2028-08',
            'dim_workload_score' => 85.0,
            'dim_wlb_score' => 85.0,
            'dim_compensation_score' => 85.0,
            'dim_safety_score' => 85.0,
            'dim_voice_score' => 68.0,
            'dim_competency_score' => 85.0,
            'final_score' => 82.17,
            'status_category' => 'good',
        ]);

        DecentWorkScore::create([
            'department_id' => $dept->id,
            'period_month' => '2028-09',
            'dim_workload_score' => 85.0,
            'dim_wlb_score' => 85.0,
            'dim_compensation_score' => 85.0,
            'dim_safety_score' => 85.0,
            'dim_voice_score' => 68.0,
            'dim_competency_score' => 85.0,
            'final_score' => 82.17,
            'status_category' => 'good',
        ]);

        // Default target = 75, high = 65 -> 68.0 triggers medium
        $res1 = $this->withToken($adminToken)
            ->postJson('/api/v1/recommendations', [
                'period' => '2028-08',
                'department_id' => $dept->id,
            ])
            ->assertOk()
            ->assertJsonPath('data.generated_count', 1);

        $this->assertSame('medium', $res1->json('data.recommendations.0.priority'));

        // Lower target threshold below 68.0 -> nothing generated for 2028-09
        config(['workbalance.recommendations.decent_work_target_threshold' => 60.0]);

        $this->withToken($adminToken)
            ->postJson('/api/v1/recommendations', [
                'period' => '2028-09',
                'department_id' => $dept->id,
            ])
            ->assertOk()
            ->assertJsonPath('data.evaluated_count', 0);

        // Raise high threshold above 68.0 -> regenerating 2028-08 upgrades priority to high
        config([
            'workbalance.recommendations.decent_work_target_threshold' => 75.0,
            'workbalance.recommendations.decent_work_high_threshold' => 70.0,
        ]);

        $res2 = $this->withToken($adminToken)
            ->postJson('/api/v1/recommendations', [
                'period' => '2028-08',
                'department_id' => $dept->id,
            ])
            ->assertOk();

        $this->assertSame('high', $res2->json('data.recommendations.0.priority'));
    }

    public function test_adopting_recommendation_creates_improvement_action_and_initial_nfr08_audit_entry(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $eng = Department::where('code', 'ENG')->firstOrFail();
        $pic = Employee::where('employee_code', 'EMP-003')->firstOrFail();

        $rec = Recommendation::create([
            'target_type' => 'department',
            'target_id' => $eng->id,
            'period' => '2028-10',
            'trigger_source' => 'decent_work_lowest_dimension',
            'title' => 'Perbaikan Dimensi Keselamatan Kerja (K3): Engineering',
            'suggested_action' => 'Lakukan inspeksi keselamatan kerja rutin.',
            'priority' => 'high',
            'is_adopted' => false,
        ]);

        $res = $this->withToken($managerToken)
            ->postJson('/api/v1/improvement-actions', [
                'recommendation_id' => $rec->id,
                'department_id' => $eng->id,
                'pic_employee_id' => $pic->id,
                'title' => 'Inspeksi K3 Area Engineering Q4',
                'action_plan' => 'Melaksanakan inspeksi panel listrik dan pelatihan K3 departemen.',
                'due_date' => '2028-10-30',
                'notes' => 'Diadopsi dari rekomendasi sistem periode 2028-10.',
            ])
            ->assertCreated()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.improvement_action.status', 'planned')
            ->assertJsonPath('data.improvement_action.recommendation_id', $rec->id)
            ->assertJsonCount(1, 'data.improvement_action.updates');

        $update = $res->json('data.improvement_action.updates.0');
        $this->assertNull($update['previous_status']);
        $this->assertSame('planned', $update['new_status']);
        $this->assertSame($this->manager->employee->id, $update['updated_by']);
        $this->assertTrue(Recommendation::findOrFail($rec->id)->is_adopted);
    }

    public function test_manual_improvement_action_and_status_updates_record_chronological_nfr08_audit_trail(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $adminToken = $this->issueJwt($this->admin);
        $eng = Department::where('code', 'ENG')->firstOrFail();
        $pic = Employee::where('employee_code', 'EMP-003')->firstOrFail();

        $created = $this->withToken($managerToken)
            ->postJson('/api/v1/improvement-actions', [
                'department_id' => $eng->id,
                'pic_employee_id' => $pic->id,
                'title' => 'Redistribusi Tugas Sprint Manual',
                'action_plan' => 'Memindahkan 2 modul back-office ke anggota dengan kapasitas longgar.',
                'due_date' => '2028-11-15',
            ])
            ->assertCreated()
            ->assertJsonCount(1, 'data.improvement_action.updates');

        $actionId = (int) $created->json('data.improvement_action.id');

        $this->withToken($managerToken)
            ->putJson("/api/v1/improvement-actions/{$actionId}", [
                'status' => 'in_progress',
                'notes' => 'Redistribusi tahap 1',
            ])
            ->assertOk()
            ->assertJsonPath('data.improvement_action.status', 'in_progress')
            ->assertJsonCount(2, 'data.improvement_action.updates')
            ->assertJsonPath('data.improvement_action.updates.1.previous_status', 'planned')
            ->assertJsonPath('data.improvement_action.updates.1.new_status', 'in_progress');

        $this->withToken($adminToken)
            ->putJson("/api/v1/improvement-actions/{$actionId}", [
                'status' => 'completed',
                'notes' => 'Beban kerja sudah seimbang',
            ])
            ->assertOk()
            ->assertJsonPath('data.improvement_action.status', 'completed')
            ->assertJsonCount(3, 'data.improvement_action.updates')
            ->assertJsonPath('data.improvement_action.updates.2.previous_status', 'in_progress')
            ->assertJsonPath('data.improvement_action.updates.2.new_status', 'completed')
            ->assertJsonPath('data.improvement_action.updates.2.updated_by', $this->admin->employee->id);

        $detail = $this->withToken($managerToken)
            ->getJson("/api/v1/improvement-actions/{$actionId}")
            ->assertOk()
            ->assertJsonCount(3, 'data.improvement_action.updates');

        $this->assertSame(
            3,
            ActionUpdate::where('improvement_action_id', $actionId)->count()
        );
        $this->assertSame(
            ['planned', 'in_progress', 'completed'],
            collect($detail->json('data.improvement_action.updates'))->pluck('new_status')->all()
        );
    }

    public function test_improvement_actions_filtering_overdue_detection_and_delete_resets_adoption(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $eng = Department::where('code', 'ENG')->firstOrFail();
        $pic = Employee::where('employee_code', 'EMP-003')->firstOrFail();

        $rec = Recommendation::create([
            'target_type' => 'employee',
            'target_id' => $pic->id,
            'period' => '2028-11',
            'trigger_source' => 'workload_risk_high',
            'title' => 'Redistribusi Beban Kerja Pegawai',
            'suggested_action' => 'Kurangi beban lembur mingguan.',
            'priority' => 'high',
            'is_adopted' => false,
        ]);

        $overdueRes = $this->withToken($managerToken)
            ->postJson('/api/v1/improvement-actions', [
                'recommendation_id' => $rec->id,
                'department_id' => $eng->id,
                'pic_employee_id' => $pic->id,
                'title' => 'Tindak Lanjut Terlambat',
                'action_plan' => 'Penjadwalan ulang backlog tugas.',
                'due_date' => now()->subDays(5)->toDateString(),
                'status' => 'planned',
            ])
            ->assertCreated();

        $overdueId = (int) $overdueRes->json('data.improvement_action.id');

        $this->withToken($managerToken)
            ->postJson('/api/v1/improvement-actions', [
                'department_id' => $eng->id,
                'pic_employee_id' => $pic->id,
                'title' => 'Tindak Lanjut Selesai',
                'action_plan' => 'Evaluasi kapasitas sprint sebelumnya.',
                'due_date' => now()->subDays(2)->toDateString(),
                'status' => 'completed',
            ])
            ->assertCreated();

        $this->withToken($managerToken)
            ->getJson('/api/v1/improvement-actions?overdue=1')
            ->assertOk()
            ->assertJsonCount(1, 'data.improvement_actions')
            ->assertJsonPath('data.improvement_actions.0.id', $overdueId)
            ->assertJsonPath('data.improvement_actions.0.is_overdue', true)
            ->assertJsonPath('data.improvement_actions.0.status', 'planned');

        $completedRes = $this->withToken($managerToken)
            ->getJson('/api/v1/improvement-actions?status=completed')
            ->assertOk()
            ->assertJsonCount(1, 'data.improvement_actions')
            ->assertJsonPath('data.improvement_actions.0.is_overdue', false);

        $this->assertEquals(50.0, (float) $completedRes->json('data.summary.completion_rate'));

        $this->withToken($managerToken)
            ->deleteJson("/api/v1/improvement-actions/{$overdueId}")
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->assertNull(ImprovementAction::find($overdueId));
        $this->assertFalse(Recommendation::findOrFail($rec->id)->is_adopted);
    }

    public function test_nfr02_survey_privacy_guard_blocks_individual_queries_on_recommendations(): void
    {
        $managerToken = $this->issueJwt($this->manager);

        $this->withToken($managerToken)
            ->getJson('/api/v1/recommendations?employee_id=1')
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        $this->withToken($managerToken)
            ->getJson('/api/v1/recommendations?include_individual=1')
            ->assertForbidden()
            ->assertJsonPath('status', 'error');
    }

    public function test_validation_rejects_invalid_recommendation_and_improvement_action_payloads(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $eng = Department::where('code', 'ENG')->firstOrFail();
        $pic = Employee::where('employee_code', 'EMP-003')->firstOrFail();

        $this->withToken($managerToken)
            ->postJson('/api/v1/recommendations', [
                'period' => '2026-99',
                'department_id' => 999999,
            ])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure([
                'status',
                'message',
                'data' => ['errors' => ['period', 'department_id']],
            ]);

        $this->withToken($managerToken)
            ->postJson('/api/v1/improvement-actions', [
                'department_id' => $eng->id,
                'pic_employee_id' => $pic->id,
                'action_plan' => 'Rencana valid lima kata.',
                'due_date' => '11-12-2026',
                'status' => 'unknown',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure([
                'status',
                'message',
                'data' => ['errors' => ['title', 'due_date', 'status']],
            ]);

        $created = $this->withToken($managerToken)
            ->postJson('/api/v1/improvement-actions', [
                'department_id' => $eng->id,
                'pic_employee_id' => $pic->id,
                'title' => 'Tindak Lanjut Valid',
                'action_plan' => 'Langkah perbaikan yang dapat diaudit.',
                'due_date' => '2028-12-10',
            ])
            ->assertCreated();

        $actionId = (int) $created->json('data.improvement_action.id');

        $this->withToken($managerToken)
            ->putJson("/api/v1/improvement-actions/{$actionId}", [
                'status' => 'unknown',
                'due_date' => 'bad',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure([
                'status',
                'message',
                'data' => ['errors' => ['status', 'due_date']],
            ]);
    }

    private function createEmployee(Department $dept, string $code, string $name): Employee
    {
        return Employee::create([
            'department_id' => $dept->id,
            'position_id' => $this->position->id,
            'employment_type_id' => $this->employmentType->id,
            'employee_code' => $code,
            'full_name' => $name,
            'join_date' => '2026-01-01',
            'status' => 'active',
        ]);
    }
}
