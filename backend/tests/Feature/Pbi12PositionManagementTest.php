<?php

namespace Tests\Feature;

use App\Models\Position;
use App\Models\UserAccount;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Pbi12PositionManagementTest extends TestCase
{
    use RefreshDatabase;

    private UserAccount $admin;

    private UserAccount $manager;

    private UserAccount $employeeUser;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(DatabaseSeeder::class);

        $this->admin = UserAccount::where('email', 'admin@workbalance.id')->firstOrFail();
        $this->manager = UserAccount::where('email', 'manager@workbalance.id')->firstOrFail();
        $this->employeeUser = UserAccount::where('email', 'pegawai1@workbalance.id')->firstOrFail();
    }

    public function test_admin_can_list_and_filter_positions_with_employee_counts(): void
    {
        $token = $this->issueJwt($this->admin);

        // List all 4 seeded positions
        $listResponse = $this->withToken($token)
            ->getJson('/api/v1/positions');

        $listResponse->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonCount(4, 'data');

        $opsSpec = collect($listResponse->json('data'))->firstWhere('title', 'Operations Specialist');
        $this->assertNotNull($opsSpec);
        $this->assertSame('Staff', $opsSpec['level']);
        $this->assertSame(2, $opsSpec['employees_count']);
        $this->assertSame(2, $opsSpec['active_employees_count']);

        // Search filter by title or description
        $this->withToken($token)
            ->getJson('/api/v1/positions?search=Senior')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Senior Software Engineer');

        // Filter by level
        $this->withToken($token)
            ->getJson('/api/v1/positions?level=Manager')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Engineering Manager');
    }

    public function test_admin_can_create_view_update_and_delete_position(): void
    {
        $token = $this->issueJwt($this->admin);

        // Create position
        $createResponse = $this->withToken($token)
            ->postJson('/api/v1/positions', [
                'title' => 'Product Operations Analyst',
                'level' => 'Staff',
                'description' => 'Menganalisis metrik operasional dan alur kerja produk.',
            ]);

        $createResponse->assertCreated()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.title', 'Product Operations Analyst')
            ->assertJsonPath('data.level', 'Staff')
            ->assertJsonPath('data.employees_count', 0)
            ->assertJsonPath('data.active_employees_count', 0);

        $positionId = $createResponse->json('data.id');

        // View single position detail
        $this->withToken($token)
            ->getJson("/api/v1/positions/{$positionId}")
            ->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.title', 'Product Operations Analyst')
            ->assertJsonPath('data.employees', []);

        // Update position
        $this->withToken($token)
            ->putJson("/api/v1/positions/{$positionId}", [
                'title' => 'Senior Product Operations Analyst',
                'level' => 'Senior',
                'description' => 'Diperbarui dengan tanggung jawab evaluasi kapasitas tim.',
            ])
            ->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.title', 'Senior Product Operations Analyst')
            ->assertJsonPath('data.level', 'Senior');

        // Delete unused position
        $this->withToken($token)
            ->deleteJson("/api/v1/positions/{$positionId}")
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseMissing('positions', ['id' => $positionId]);
    }

    public function test_position_validation_rejects_duplicate_title_and_missing_required_fields(): void
    {
        $token = $this->issueJwt($this->admin);

        // Missing required fields
        $this->withToken($token)
            ->postJson('/api/v1/positions', [])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure(['status', 'message', 'data' => ['errors' => ['title', 'level']]]);

        // Duplicate title (Engineering Manager already exists)
        $this->withToken($token)
            ->postJson('/api/v1/positions', [
                'title' => 'Engineering Manager',
                'level' => 'Manager',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure(['status', 'message', 'data' => ['errors' => ['title']]]);

        // Update title to another existing position's title must fail
        $staffPos = Position::where('title', 'Operations Specialist')->firstOrFail();
        $this->withToken($token)
            ->putJson("/api/v1/positions/{$staffPos->id}", [
                'title' => 'Engineering Manager',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error');
    }

    public function test_admin_cannot_delete_position_referenced_by_employees(): void
    {
        $token = $this->issueJwt($this->admin);
        $usedPosition = Position::where('title', 'Senior Software Engineer')->firstOrFail();

        $this->withToken($token)
            ->deleteJson("/api/v1/positions/{$usedPosition->id}")
            ->assertConflict()
            ->assertJsonPath('status', 'error');

        $this->assertDatabaseHas('positions', ['id' => $usedPosition->id]);
    }

    public function test_rbac_manager_has_read_only_access_to_positions(): void
    {
        $managerToken = $this->issueJwt($this->manager);
        $position = Position::where('title', 'Engineering Manager')->firstOrFail();

        $this->withToken($managerToken)
            ->getJson('/api/v1/positions')
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->withToken($managerToken)
            ->getJson("/api/v1/positions/{$position->id}")
            ->assertOk()
            ->assertJsonPath('data.title', 'Engineering Manager');

        $this->withToken($managerToken)
            ->postJson('/api/v1/positions', [
                'title' => 'Blocked Manager Position',
                'level' => 'Staff',
            ])
            ->assertForbidden();

        $this->withToken($managerToken)
            ->putJson("/api/v1/positions/{$position->id}", [
                'title' => 'Blocked Manager Update',
            ])
            ->assertForbidden();

        $this->withToken($managerToken)
            ->deleteJson("/api/v1/positions/{$position->id}")
            ->assertForbidden();
    }

    public function test_rbac_employee_and_guest_are_blocked_from_position_management(): void
    {
        $position = Position::where('title', 'Operations Specialist')->firstOrFail();

        // Guest (401)
        $this->getJson('/api/v1/positions')->assertUnauthorized();
        $this->postJson('/api/v1/positions', [])->assertUnauthorized();

        // Employee (403)
        $employeeToken = $this->issueJwt($this->employeeUser);

        $this->withToken($employeeToken)->getJson('/api/v1/positions')->assertForbidden();
        $this->withToken($employeeToken)->getJson("/api/v1/positions/{$position->id}")->assertForbidden();
        $this->withToken($employeeToken)->postJson('/api/v1/positions', [
            'title' => 'Blocked Employee Position',
            'level' => 'Staff',
        ])->assertForbidden();
        $this->withToken($employeeToken)->putJson("/api/v1/positions/{$position->id}", [
            'title' => 'Blocked',
        ])->assertForbidden();
        $this->withToken($employeeToken)->deleteJson("/api/v1/positions/{$position->id}")->assertForbidden();
    }

    public function test_position_validation_normalizes_whitespace_and_rejects_invalid_query_params(): void
    {
        $token = $this->issueJwt($this->admin);

        // Whitespace-padded duplicate title collides after normalization
        $this->withToken($token)
            ->postJson('/api/v1/positions', [
                'title' => '  Engineering   Manager  ',
                'level' => 'Manager',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure(['status', 'message', 'data' => ['errors' => ['title']]]);

        // Valid input with extra internal whitespace is normalized cleanly
        $created = $this->withToken($token)
            ->postJson('/api/v1/positions', [
                'title' => '  Security   Analyst  ',
                'level' => '  Senior  ',
                'description' => '   ',
            ])
            ->assertCreated()
            ->assertJsonPath('data.title', 'Security Analyst')
            ->assertJsonPath('data.level', 'Senior')
            ->assertJsonPath('data.description', null);

        $this->assertDatabaseHas('positions', [
            'id' => $created->json('data.id'),
            'title' => 'Security Analyst',
            'level' => 'Senior',
        ]);

        // Invalid oversized query parameter rejected cleanly
        $tooLongLevel = str_repeat('X', 51);
        $this->withToken($token)
            ->getJson("/api/v1/positions?level={$tooLongLevel}")
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure(['status', 'message', 'data' => ['errors' => ['level']]]);
    }

    public function test_position_not_found_returns_standard_error_envelope(): void
    {
        $token = $this->issueJwt($this->admin);

        $this->withToken($token)
            ->getJson('/api/v1/positions/999999')
            ->assertNotFound()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure(['status', 'message']);

        $this->withToken($token)
            ->putJson('/api/v1/positions/999999', ['title' => 'Ghost Position'])
            ->assertNotFound()
            ->assertJsonPath('status', 'error');

        $this->withToken($token)
            ->deleteJson('/api/v1/positions/999999')
            ->assertNotFound()
            ->assertJsonPath('status', 'error');
    }

    public function test_position_search_escapes_sql_like_wildcards(): void
    {
        $token = $this->issueJwt($this->admin);

        $this->withToken($token)
            ->getJson('/api/v1/positions?search='.urlencode('%'))
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $this->withToken($token)
            ->getJson('/api/v1/positions?search='.urlencode('_____'))
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }
}
