<?php

namespace Tests\Feature;

use App\Models\Competency;
use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeCompetency;
use App\Models\EmploymentType;
use App\Models\Position;
use App\Models\UserAccount;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Pbi13EmployeeCompetencyManagementTest extends TestCase
{
    use RefreshDatabase;

    private UserAccount $admin;

    private UserAccount $manager;

    private UserAccount $employee1;

    private UserAccount $employee2;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(DatabaseSeeder::class);

        $this->admin = UserAccount::where('email', 'admin@workbalance.id')->firstOrFail();
        $this->manager = UserAccount::where('email', 'manager@workbalance.id')->firstOrFail();
        $this->employee1 = UserAccount::where('email', 'pegawai1@workbalance.id')->firstOrFail();
        $this->employee2 = UserAccount::where('email', 'pegawai2@workbalance.id')->firstOrFail();
    }

    public function test_manager_and_admin_can_crud_competency_catalog_and_restrict_delete_referenced_items(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $adminToken = $this->issueJwt($this->admin);

        // List 6 seeded competencies
        $this->withToken($managerToken)
            ->getJson('/api/v1/competencies')
            ->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonCount(6, 'data.competencies')
            ->assertJsonPath('data.summary.total', 6)
            ->assertJsonPath('data.summary.assessed_records_count', 5);

        // Filter by category and search
        $this->withToken($managerToken)
            ->getJson('/api/v1/competencies?category=Teknis&search=Arsitektur')
            ->assertOk()
            ->assertJsonCount(1, 'data.competencies')
            ->assertJsonPath('data.competencies.0.name', 'Rekayasa & Arsitektur Sistem');

        // Create new competency
        $createRes = $this->withToken($managerToken)
            ->postJson('/api/v1/competencies', [
                'name' => 'Design Thinking & Ergonomi Kerja',
                'category' => 'Desain Proses',
                'description' => 'Perancangan alur kerja sehat dan berpusat pada manusia.',
            ]);

        $createRes->assertCreated()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.name', 'Design Thinking & Ergonomi Kerja')
            ->assertJsonPath('data.employee_competencies_count', 0);

        $competencyId = $createRes->json('data.id');

        // View detail & update
        $this->withToken($adminToken)
            ->getJson("/api/v1/competencies/{$competencyId}")
            ->assertOk()
            ->assertJsonPath('data.name', 'Design Thinking & Ergonomi Kerja');

        $this->withToken($adminToken)
            ->putJson("/api/v1/competencies/{$competencyId}", [
                'name' => 'Ergonomi & Optimasi Alur Kerja',
                'category' => 'Kepatuhan',
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Ergonomi & Optimasi Alur Kerja')
            ->assertJsonPath('data.category', 'Kepatuhan');

        // Cannot delete a competency still referenced by employee_competencies (409 Conflict)
        $referenced = Competency::where('name', 'Rekayasa & Arsitektur Sistem')->firstOrFail();
        $this->withToken($adminToken)
            ->deleteJson("/api/v1/competencies/{$referenced->id}")
            ->assertStatus(409)
            ->assertJsonPath('status', 'error');

        // Can delete unreferenced competency
        $this->withToken($adminToken)
            ->deleteJson("/api/v1/competencies/{$competencyId}")
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseMissing('competencies', ['id' => $competencyId]);
    }

    public function test_employee_can_read_competency_catalog_but_cannot_mutate_it(): void
    {
        $empToken = $this->issueJwt($this->employee1);
        $competency = Competency::where('name', 'Analisis Data & Pengambilan Keputusan')->firstOrFail();

        $this->withToken($empToken)
            ->getJson('/api/v1/competencies')
            ->assertOk()
            ->assertJsonCount(6, 'data.competencies');

        $this->withToken($empToken)
            ->getJson("/api/v1/competencies/{$competency->id}")
            ->assertOk();

        $this->withToken($empToken)
            ->postJson('/api/v1/competencies', [
                'name' => 'Kompetensi Tidak Sah',
                'category' => 'Teknis',
            ])
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        $this->withToken($empToken)
            ->putJson("/api/v1/competencies/{$competency->id}", [
                'name' => 'Ubah Ilegal',
            ])
            ->assertForbidden();

        $this->withToken($empToken)
            ->deleteJson("/api/v1/competencies/{$competency->id}")
            ->assertForbidden();
    }

    public function test_manager_can_list_filter_and_verify_gap_metrics_and_summary(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $opsDept = Department::where('code', 'OPS')->firstOrFail();

        $res = $this->withToken($managerToken)
            ->getJson('/api/v1/employee-competencies');

        $res->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonCount(5, 'data.employee_competencies')
            ->assertJsonPath('data.summary.total', 5)
            ->assertJsonPath('data.summary.met_count', 2)
            ->assertJsonPath('data.summary.gap_count', 2)
            ->assertJsonPath('data.summary.critical_gap_count', 1)
            ->assertJsonPath('data.summary.below_target_count', 3)
            ->assertJsonPath('data.summary.assessed_employees_count', 3);

        $this->assertEquals(40.0, (float) $res->json('data.summary.target_achievement_rate'));

        // Default ordering places critical_gap first (EMP-004, level 2 vs target 4)
        $first = $res->json('data.employee_competencies.0');
        $this->assertSame('EMP-004', $first['employee']['employee_code']);
        $this->assertSame(2, $first['gap']);
        $this->assertEquals(50.0, (float) $first['attainment_rate']);
        $this->assertSame('critical_gap', $first['gap_status']);
        $this->assertTrue($first['needs_training']);

        // Filter gap_status=met (2 records)
        $this->withToken($managerToken)
            ->getJson('/api/v1/employee-competencies?gap_status=met')
            ->assertOk()
            ->assertJsonCount(2, 'data.employee_competencies');

        // Filter gap_status=gap (2 records)
        $this->withToken($managerToken)
            ->getJson('/api/v1/employee-competencies?gap_status=gap')
            ->assertOk()
            ->assertJsonCount(2, 'data.employee_competencies');

        // Filter gap_status=critical_gap (1 record)
        $this->withToken($managerToken)
            ->getJson('/api/v1/employee-competencies?gap_status=critical_gap')
            ->assertOk()
            ->assertJsonCount(1, 'data.employee_competencies');

        // Filter department_id + category + search
        $this->withToken($managerToken)
            ->getJson("/api/v1/employee-competencies?department_id={$opsDept->id}&category=Kepatuhan")
            ->assertOk()
            ->assertJsonCount(1, 'data.employee_competencies')
            ->assertJsonPath('data.employee_competencies.0.employee.employee_code', 'EMP-004');
    }

    public function test_manager_can_create_view_update_and_delete_employee_competency(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $emp3 = Employee::where('employee_code', 'EMP-003')->firstOrFail();
        $analyticsComp = Competency::where('name', 'Analisis Data & Pengambilan Keputusan')->firstOrFail();

        // Create assessment with gap of 3 (critical_gap)
        $createRes = $this->withToken($managerToken)
            ->postJson('/api/v1/employee-competencies', [
                'employee_id' => $emp3->id,
                'competency_id' => $analyticsComp->id,
                'current_level' => 2,
                'target_level' => 5,
            ]);

        $createRes->assertCreated()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.gap', 3)
            ->assertJsonPath('data.gap_status', 'critical_gap')
            ->assertJsonPath('data.needs_training', true);

        $this->assertEquals(40.0, (float) $createRes->json('data.attainment_rate'));
        $recordId = $createRes->json('data.id');

        // View detail
        $this->withToken($managerToken)
            ->getJson("/api/v1/employee-competencies/{$recordId}")
            ->assertOk()
            ->assertJsonPath('data.employee.full_name', 'Alya Permata')
            ->assertJsonPath('data.competency.name', 'Analisis Data & Pengambilan Keputusan');

        // Update current_level to match target -> gap becomes 0 (met)
        $updateRes = $this->withToken($managerToken)
            ->putJson("/api/v1/employee-competencies/{$recordId}", [
                'current_level' => 5,
            ]);

        $updateRes->assertOk()
            ->assertJsonPath('data.gap', 0)
            ->assertJsonPath('data.gap_status', 'met')
            ->assertJsonPath('data.needs_training', false);

        $this->assertEquals(100.0, (float) $updateRes->json('data.attainment_rate'));

        // Delete assessment
        $this->withToken($managerToken)
            ->deleteJson("/api/v1/employee-competencies/{$recordId}")
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseMissing('employee_competencies', ['id' => $recordId]);
    }

    public function test_duplicate_pair_and_inactive_employee_are_rejected_with_conflict(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $emp3 = Employee::where('employee_code', 'EMP-003')->firstOrFail();
        $existingComp = Competency::where('name', 'Rekayasa & Arsitektur Sistem')->firstOrFail();
        $freshComp = Competency::where('name', 'Analisis Data & Pengambilan Keputusan')->firstOrFail();

        // Duplicate (EMP-003, Rekayasa & Arsitektur Sistem) -> 409 Conflict
        $this->withToken($managerToken)
            ->postJson('/api/v1/employee-competencies', [
                'employee_id' => $emp3->id,
                'competency_id' => $existingComp->id,
                'current_level' => 3,
                'target_level' => 4,
            ])
            ->assertStatus(409)
            ->assertJsonPath('status', 'error');

        // Create inactive employee and reject competency assessment -> 409 Conflict
        $inactiveAccount = UserAccount::create([
            'email' => 'nonaktif.comp@workbalance.id',
            'password_hash' => 'hashed',
            'role' => 'employee',
            'is_active' => false,
        ]);

        $inactiveEmployee = Employee::create([
            'user_account_id' => $inactiveAccount->id,
            'department_id' => $emp3->department_id,
            'position_id' => Position::firstOrFail()->id,
            'employment_type_id' => EmploymentType::firstOrFail()->id,
            'employee_code' => 'EMP-998',
            'full_name' => 'Pegawai Nonaktif Uji',
            'join_date' => '2025-01-10',
            'status' => 'inactive',
        ]);

        $this->withToken($managerToken)
            ->postJson('/api/v1/employee-competencies', [
                'employee_id' => $inactiveEmployee->id,
                'competency_id' => $freshComp->id,
                'current_level' => 2,
                'target_level' => 4,
            ])
            ->assertStatus(409)
            ->assertJsonPath('status', 'error');
    }

    public function test_employee_can_manage_only_own_competencies_and_cannot_access_others(): void
    {
        $emp1Token = $this->issueJwt($this->employee1);
        $emp1 = $this->employee1->employee;
        $emp2 = $this->employee2->employee;
        $freshComp = Competency::where('name', 'Analisis Data & Pengambilan Keputusan')->firstOrFail();

        // Even if employee passes employee_id filter for another employee, only their own 2 records return
        $listRes = $this->withToken($emp1Token)
            ->getJson("/api/v1/employee-competencies?employee_id={$emp2->id}");

        $listRes->assertOk()
            ->assertJsonCount(2, 'data.employee_competencies');

        foreach ($listRes->json('data.employee_competencies') as $row) {
            $this->assertSame($emp1->id, $row['employee_id']);
        }

        // Employee cannot create record for another employee -> 403 Forbidden
        $this->withToken($emp1Token)
            ->postJson('/api/v1/employee-competencies', [
                'employee_id' => $emp2->id,
                'competency_id' => $freshComp->id,
                'current_level' => 3,
                'target_level' => 4,
            ])
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        // Employee can create, view, update, and delete their own competency without specifying employee_id
        $ownCreate = $this->withToken($emp1Token)
            ->postJson('/api/v1/employee-competencies', [
                'competency_id' => $freshComp->id,
                'current_level' => 3,
                'target_level' => 5,
            ]);

        $ownCreate->assertCreated()
            ->assertJsonPath('data.employee_id', $emp1->id)
            ->assertJsonPath('data.gap', 2)
            ->assertJsonPath('data.gap_status', 'critical_gap');

        $ownRecordId = $ownCreate->json('data.id');

        $this->withToken($emp1Token)
            ->putJson("/api/v1/employee-competencies/{$ownRecordId}", [
                'current_level' => 4,
            ])
            ->assertOk()
            ->assertJsonPath('data.gap', 1)
            ->assertJsonPath('data.gap_status', 'gap');

        $this->withToken($emp1Token)
            ->deleteJson("/api/v1/employee-competencies/{$ownRecordId}")
            ->assertOk();

        // Employee cannot view, update, or delete another employee's competency record -> 403 Forbidden
        $emp2Record = EmployeeCompetency::where('employee_id', $emp2->id)->firstOrFail();

        $this->withToken($emp1Token)
            ->getJson("/api/v1/employee-competencies/{$emp2Record->id}")
            ->assertForbidden();

        $this->withToken($emp1Token)
            ->putJson("/api/v1/employee-competencies/{$emp2Record->id}", [
                'current_level' => 5,
            ])
            ->assertForbidden();

        $this->withToken($emp1Token)
            ->deleteJson("/api/v1/employee-competencies/{$emp2Record->id}")
            ->assertForbidden();
    }

    public function test_validation_rejects_invalid_levels_and_missing_fields(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $emp3 = Employee::where('employee_code', 'EMP-003')->firstOrFail();
        $comp = Competency::where('name', 'Analisis Data & Pengambilan Keputusan')->firstOrFail();

        // Invalid level bounds (0 and 6) + missing competency_id
        $this->withToken($managerToken)
            ->postJson('/api/v1/employee-competencies', [
                'employee_id' => $emp3->id,
                'current_level' => 0,
                'target_level' => 6,
            ])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure([
                'status',
                'message',
                'data' => ['errors' => ['competency_id', 'current_level', 'target_level']],
            ]);

        // Duplicate catalog name
        $this->withToken($managerToken)
            ->postJson('/api/v1/competencies', [
                'name' => $comp->name,
                'category' => 'Analitik',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure([
                'status',
                'message',
                'data' => ['errors' => ['name']],
            ]);
    }

    public function test_unauthenticated_requests_are_rejected(): void
    {
        $this->getJson('/api/v1/competencies')->assertUnauthorized();
        $this->getJson('/api/v1/employee-competencies')->assertUnauthorized();
    }
}
