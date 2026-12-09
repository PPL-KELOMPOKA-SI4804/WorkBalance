<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Employee;
use App\Models\SafetyIncident;
use App\Models\UserAccount;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Pbi14SafetyIncidentManagementTest extends TestCase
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

    public function test_guest_cannot_access_safety_incidents_endpoints(): void
    {
        $this->getJson('/api/v1/safety-incidents')
            ->assertUnauthorized()
            ->assertJsonPath('status', 'error');

        $this->postJson('/api/v1/safety-incidents', [
            'incident_date' => now()->toDateString(),
            'location' => 'Area Lobby',
            'severity' => 'minor',
            'description' => 'Permintaan tanpa token autentikasi harus ditolak oleh guard JWT.',
        ])
            ->assertUnauthorized()
            ->assertJsonPath('status', 'error');
    }

    public function test_employee_lists_only_own_incidents_and_can_create_edit_and_delete_reported_incident(): void
    {
        $token = $this->issueJwt($this->employee1);
        $emp3 = Employee::where('employee_code', 'EMP-003')->firstOrFail();
        $emp4 = Employee::where('employee_code', 'EMP-004')->firstOrFail();

        // Even when trying to query reported_by=emp4, employee sees only their own 2 incidents
        $listRes = $this->withToken($token)
            ->getJson("/api/v1/safety-incidents?reported_by={$emp4->id}");

        $listRes->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonCount(2, 'data.incidents')
            ->assertJsonPath('data.summary.total', 2)
            ->assertJsonPath('data.summary.reported', 1)
            ->assertJsonPath('data.summary.resolved', 1)
            ->assertJsonPath('data.summary.severe_count', 0);

        $this->assertEquals(50.0, (float) $listRes->json('data.summary.resolution_rate'));
        $this->assertEquals(100.0, (float) $listRes->json('data.summary.severity_penalty_score'));
        $this->assertEquals(75.0, (float) $listRes->json('data.summary.safety_score'));

        foreach ($listRes->json('data.incidents') as $row) {
            $this->assertSame($emp3->id, $row['reported_by']);
        }

        // Submit new incident without department_id -> defaults to reporter's own department & status=reported
        $createRes = $this->withToken($token)
            ->postJson('/api/v1/safety-incidents', [
                'incident_date' => now()->toDateString(),
                'location' => 'Lorong Barat Lantai 1',
                'severity' => 'minor',
                'description' => 'Lampu penerangan jalur evakuasi redup dan perlu penggantian segera.',
            ]);

        $createRes->assertCreated()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.reported_by', $emp3->id)
            ->assertJsonPath('data.department_id', $emp3->department_id)
            ->assertJsonPath('data.status', 'reported')
            ->assertJsonPath('data.severity', 'minor');

        $createdId = $createRes->json('data.id');

        // View detail
        $this->withToken($token)
            ->getJson("/api/v1/safety-incidents/{$createdId}")
            ->assertOk()
            ->assertJsonPath('data.location', 'Lorong Barat Lantai 1');

        // Edit own reported incident
        $this->withToken($token)
            ->putJson("/api/v1/safety-incidents/{$createdId}", [
                'location' => 'Lorong Evakuasi Barat Lantai 1',
                'severity' => 'moderate',
                'description' => 'Dua titik lampu jalur evakuasi mati total saat pergantian shift malam.',
            ])
            ->assertOk()
            ->assertJsonPath('data.location', 'Lorong Evakuasi Barat Lantai 1')
            ->assertJsonPath('data.severity', 'moderate')
            ->assertJsonPath('data.status', 'reported');

        // Delete own reported incident
        $this->withToken($token)
            ->deleteJson("/api/v1/safety-incidents/{$createdId}")
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseMissing('safety_incidents', ['id' => $createdId]);
    }

    public function test_employee_cannot_view_edit_or_delete_other_employees_incident(): void
    {
        $token = $this->issueJwt($this->employee1);
        $emp4 = Employee::where('employee_code', 'EMP-004')->firstOrFail();
        $otherIncident = SafetyIncident::where('reported_by', $emp4->id)->firstOrFail();

        $this->withToken($token)
            ->getJson("/api/v1/safety-incidents/{$otherIncident->id}")
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        $this->withToken($token)
            ->putJson("/api/v1/safety-incidents/{$otherIncident->id}", [
                'location' => 'Area Lain',
            ])
            ->assertForbidden();

        $this->withToken($token)
            ->deleteJson("/api/v1/safety-incidents/{$otherIncident->id}")
            ->assertForbidden();
    }

    public function test_employee_cannot_change_status_or_mutate_non_reported_incident(): void
    {
        $token = $this->issueJwt($this->employee1);
        $emp3 = Employee::where('employee_code', 'EMP-003')->firstOrFail();

        $reportedIncident = SafetyIncident::where('reported_by', $emp3->id)
            ->where('status', 'reported')
            ->firstOrFail();

        $resolvedIncident = SafetyIncident::where('reported_by', $emp3->id)
            ->where('status', 'resolved')
            ->firstOrFail();

        // Reporter cannot update status directly -> 403 Forbidden
        $this->withToken($token)
            ->putJson("/api/v1/safety-incidents/{$reportedIncident->id}", [
                'status' => 'resolved',
            ])
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        // Reporter cannot edit or delete already resolved incident -> 409 Conflict
        $this->withToken($token)
            ->putJson("/api/v1/safety-incidents/{$resolvedIncident->id}", [
                'location' => 'Perubahan Ilegal',
            ])
            ->assertStatus(409);

        $this->withToken($token)
            ->deleteJson("/api/v1/safety-incidents/{$resolvedIncident->id}")
            ->assertStatus(409);
    }

    public function test_manager_and_admin_can_filter_incidents_and_verify_prd_safety_dimension_score(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $opsDept = Department::where('code', 'OPS')->firstOrFail();

        $res = $this->withToken($managerToken)
            ->getJson('/api/v1/safety-incidents');

        $res->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonCount(4, 'data.incidents')
            ->assertJsonPath('data.summary.total', 4)
            ->assertJsonPath('data.summary.reported', 1)
            ->assertJsonPath('data.summary.investigating', 1)
            ->assertJsonPath('data.summary.resolved', 2)
            ->assertJsonPath('data.summary.minor_count', 2)
            ->assertJsonPath('data.summary.moderate_count', 1)
            ->assertJsonPath('data.summary.severe_count', 1);

        // PRD Dimension 4: severe=1 -> penalty 50; resolved=2/4 -> 50%; safety_score=(50+50)/2=50.0
        $this->assertEquals(50.0, (float) $res->json('data.summary.resolution_rate'));
        $this->assertEquals(50.0, (float) $res->json('data.summary.severity_penalty_score'));
        $this->assertEquals(50.0, (float) $res->json('data.summary.safety_score'));

        // Ordering prioritizes reported first, then investigating, then resolved
        $this->assertSame('reported', $res->json('data.incidents.0.status'));
        $this->assertSame('investigating', $res->json('data.incidents.1.status'));

        // Filter by severity=severe & department_id=OPS
        $this->withToken($managerToken)
            ->getJson("/api/v1/safety-incidents?severity=severe&department_id={$opsDept->id}")
            ->assertOk()
            ->assertJsonCount(1, 'data.incidents')
            ->assertJsonPath('data.incidents.0.location', 'Gudang Operasional Shift B');

        // Filter by search & date_from
        $fromDate = now()->subDays(5)->toDateString();
        $this->withToken($managerToken)
            ->getJson("/api/v1/safety-incidents?search=Server&date_from={$fromDate}")
            ->assertOk()
            ->assertJsonCount(1, 'data.incidents')
            ->assertJsonPath('data.incidents.0.location', 'Ruang Server Lantai 3');
    }

    public function test_manager_can_investigate_and_resolve_incident_and_update_safety_score(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $reportedIncident = SafetyIncident::where('status', 'reported')->firstOrFail();

        // Transition reported -> investigating
        $this->withToken($managerToken)
            ->putJson("/api/v1/safety-incidents/{$reportedIncident->id}", [
                'status' => 'investigating',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'investigating');

        // Transition investigating -> resolved
        $this->withToken($managerToken)
            ->putJson("/api/v1/safety-incidents/{$reportedIncident->id}", [
                'status' => 'resolved',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'resolved');

        // Now 3/4 incidents are resolved (75%) -> safety_score = (50 + 75) / 2 = 62.5
        $listRes = $this->withToken($managerToken)
            ->getJson('/api/v1/safety-incidents')
            ->assertOk()
            ->assertJsonPath('data.summary.resolved', 3);

        $this->assertEquals(75.0, (float) $listRes->json('data.summary.resolution_rate'));
        $this->assertEquals(62.5, (float) $listRes->json('data.summary.safety_score'));
    }

    public function test_deleting_investigating_or_resolved_incident_is_blocked_for_audit_integrity(): void
    {
        $adminToken = $this->issueJwt($this->admin);

        $investigating = SafetyIncident::where('status', 'investigating')->firstOrFail();
        $resolved = SafetyIncident::where('status', 'resolved')->firstOrFail();
        $reported = SafetyIncident::where('status', 'reported')->firstOrFail();

        $this->withToken($adminToken)
            ->deleteJson("/api/v1/safety-incidents/{$investigating->id}")
            ->assertStatus(409)
            ->assertJsonPath('status', 'error');

        $this->withToken($adminToken)
            ->deleteJson("/api/v1/safety-incidents/{$resolved->id}")
            ->assertStatus(409);

        $this->withToken($adminToken)
            ->deleteJson("/api/v1/safety-incidents/{$reported->id}")
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseMissing('safety_incidents', ['id' => $reported->id]);
    }

    public function test_validation_rejects_future_date_invalid_severity_and_short_description(): void
    {
        $token = $this->issueJwt($this->employee1);

        $this->withToken($token)
            ->postJson('/api/v1/safety-incidents', [
                'incident_date' => now()->addDays(2)->toDateString(),
                'location' => 'A',
                'severity' => 'critical',
                'description' => 'Singkat',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure([
                'status',
                'message',
                'data' => ['errors' => ['incident_date', 'location', 'severity', 'description']],
            ]);
    }
}
