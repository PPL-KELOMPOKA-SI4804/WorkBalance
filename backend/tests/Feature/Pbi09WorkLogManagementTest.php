<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Employee;
use App\Models\Task;
use App\Models\TaskAssignment;
use App\Models\UserAccount;
use App\Models\WorkLog;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\WorkLogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Pbi09WorkLogManagementTest extends TestCase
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
        $this->seed(WorkLogSeeder::class);

        $this->admin = UserAccount::where('email', 'admin@workbalance.id')->firstOrFail();
        $this->manager = UserAccount::where('email', 'manager@workbalance.id')->firstOrFail();
        $this->employee1 = UserAccount::where('email', 'pegawai1@workbalance.id')->firstOrFail();
        $this->employee2 = UserAccount::where('email', 'pegawai2@workbalance.id')->firstOrFail();
    }

    public function test_guest_cannot_access_work_logs_endpoints(): void
    {
        $this->getJson('/api/v1/work-logs')
            ->assertUnauthorized()
            ->assertJsonPath('status', 'error');

        $this->postJson('/api/v1/work-logs', [
            'work_date' => now()->toDateString(),
            'hours_spent' => 4,
            'activity_description' => 'Percobaan tanpa token harus ditolak.',
        ])
            ->assertUnauthorized()
            ->assertJsonPath('status', 'error');
    }

    public function test_employee_lists_only_own_work_logs_and_assignments_with_estimation_comparison(): void
    {
        $token = $this->issueJwt($this->employee1);

        $response = $this->withToken($token)
            ->getJson('/api/v1/work-logs');

        $response->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonCount(3, 'data.work_logs')
            ->assertJsonCount(2, 'data.assignments')
            ->assertJsonPath('data.summary.total_logs', 3)
            ->assertJsonPath('data.summary.overtime_days_count', 0);

        $this->assertEquals(18.0, $response->json('data.summary.total_hours_spent'));
        $this->assertEquals(28.0, $response->json('data.summary.total_estimated_hours'));
        $this->assertEquals(18.0, $response->json('data.summary.total_linked_actual_hours'));
        $this->assertEquals(64.3, $response->json('data.summary.overall_realization_rate'));

        // Verify assignment estimation vs realization breakdown (14h of 16h -> variance -2h, 87.5%)
        $task1Assignment = collect($response->json('data.assignments'))
            ->first(fn ($item) => str_contains($item['task']['title'], 'Autentikasi Sanctum'));

        $this->assertNotNull($task1Assignment);
        $this->assertEquals(16.0, $task1Assignment['estimated_hours']);
        $this->assertEquals(14.0, $task1Assignment['actual_hours']);
        $this->assertEquals(-2.0, $task1Assignment['variance_hours']);
        $this->assertEquals(87.5, $task1Assignment['realization_rate']);
    }

    public function test_employee_can_create_view_update_and_delete_own_work_log_and_auto_start_assignment(): void
    {
        $token = $this->issueJwt($this->employee1);
        $emp3 = Employee::where('employee_code', 'EMP-003')->firstOrFail();

        // Task 2 assignment starts as 'assigned' with task status 'open'
        $assignedItem = TaskAssignment::where('employee_id', $emp3->id)
            ->where('status', 'assigned')
            ->with('task')
            ->firstOrFail();

        $today = now()->toDateString();

        $createResponse = $this->withToken($token)
            ->postJson('/api/v1/work-logs', [
                'task_assignment_id' => $assignedItem->id,
                'work_date' => $today,
                'hours_spent' => 3.5,
                'activity_description' => 'Optimasi kueri indeks agregasi laporan mingguan pada MySQL.',
            ]);

        $createResponse->assertCreated()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.employee_id', $emp3->id)
            ->assertJsonPath('data.task_assignment_id', $assignedItem->id);

        $this->assertEquals(3.5, (float) $createResponse->json('data.hours_spent'));

        $createdId = $createResponse->json('data.id');

        // Auto-transition assignment & task from assigned/open to in_progress
        $this->assertDatabaseHas('task_assignments', [
            'id' => $assignedItem->id,
            'status' => 'in_progress',
        ]);
        $this->assertDatabaseHas('tasks', [
            'id' => $assignedItem->task_id,
            'status' => 'in_progress',
        ]);

        // View single own work log
        $this->withToken($token)
            ->getJson("/api/v1/work-logs/{$createdId}")
            ->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.id', $createdId);

        // Update own work log
        $updateResponse = $this->withToken($token)
            ->putJson("/api/v1/work-logs/{$createdId}", [
                'hours_spent' => 5.0,
                'activity_description' => 'Optimasi indeks agregasi serta verifikasi rencana eksekusi kueri.',
            ]);

        $updateResponse->assertOk()
            ->assertJsonPath('status', 'success');
        $this->assertEquals(5.0, (float) $updateResponse->json('data.hours_spent'));

        // Delete own work log
        $this->withToken($token)
            ->deleteJson("/api/v1/work-logs/{$createdId}")
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseMissing('work_logs', ['id' => $createdId]);
    }

    public function test_employee_cannot_view_update_or_delete_other_employees_work_log(): void
    {
        $token = $this->issueJwt($this->employee1);
        $emp4 = Employee::where('employee_code', 'EMP-004')->firstOrFail();
        $otherLog = WorkLog::where('employee_id', $emp4->id)->firstOrFail();

        $this->withToken($token)
            ->getJson("/api/v1/work-logs/{$otherLog->id}")
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        $this->withToken($token)
            ->putJson("/api/v1/work-logs/{$otherLog->id}", [
                'hours_spent' => 2.0,
                'activity_description' => 'Percobaan ubah log milik pegawai lain.',
            ])
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        $this->withToken($token)
            ->deleteJson("/api/v1/work-logs/{$otherLog->id}")
            ->assertForbidden()
            ->assertJsonPath('status', 'error');
    }

    public function test_employee_cannot_log_work_against_another_employees_task_assignment(): void
    {
        $token = $this->issueJwt($this->employee1);
        $emp4 = Employee::where('employee_code', 'EMP-004')->firstOrFail();
        $otherAssignment = TaskAssignment::where('employee_id', $emp4->id)->firstOrFail();

        $this->withToken($token)
            ->postJson('/api/v1/work-logs', [
                'task_assignment_id' => $otherAssignment->id,
                'work_date' => now()->toDateString(),
                'hours_spent' => 2.0,
                'activity_description' => 'Mencatat jam ke penugasan pegawai lain harus ditolak.',
            ])
            ->assertForbidden()
            ->assertJsonPath('status', 'error');
    }

    public function test_daily_work_hours_exceeding_24_hours_is_rejected_with_conflict(): void
    {
        $token = $this->issueJwt($this->employee1);
        $targetDate = now()->toDateString(); // EMP-003 already has 4.0h seeded on today

        $this->withToken($token)
            ->postJson('/api/v1/work-logs', [
                'work_date' => $targetDate,
                'hours_spent' => 21.0,
                'activity_description' => 'Total 25 jam pada tanggal yang sama harus ditolak.',
            ])
            ->assertConflict()
            ->assertJsonPath('status', 'error');
    }

    public function test_manager_can_view_and_filter_all_work_logs_and_realization_metrics(): void
    {
        $token = $this->issueJwt($this->manager);
        $emp4 = Employee::where('employee_code', 'EMP-004')->firstOrFail();
        $engDept = Department::where('code', 'ENG')->firstOrFail();
        $emp4Assignment = TaskAssignment::where('employee_id', $emp4->id)->firstOrFail();

        $listResponse = $this->withToken($token)
            ->getJson('/api/v1/work-logs');

        $listResponse->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonCount(5, 'data.work_logs')
            ->assertJsonCount(4, 'data.assignments')
            ->assertJsonPath('data.summary.total_logs', 5)
            ->assertJsonPath('data.summary.overtime_days_count', 1);

        $this->assertEquals(33.0, $listResponse->json('data.summary.total_hours_spent'));

        // Filter by employee_id
        $this->withToken($token)
            ->getJson("/api/v1/work-logs?employee_id={$emp4->id}")
            ->assertOk()
            ->assertJsonCount(1, 'data.work_logs')
            ->assertJsonPath('data.work_logs.0.employee.employee_code', 'EMP-004');

        // Filter by department_id (ENG has 3 logs from EMP-003)
        $this->withToken($token)
            ->getJson("/api/v1/work-logs?department_id={$engDept->id}")
            ->assertOk()
            ->assertJsonCount(3, 'data.work_logs');

        // Filter by task_assignment_id
        $this->withToken($token)
            ->getJson("/api/v1/work-logs?task_assignment_id={$emp4Assignment->id}")
            ->assertOk()
            ->assertJsonCount(1, 'data.work_logs');

        // Filter by date_from & date_to & search
        $yesterday = now()->subDays(1)->toDateString();
        $this->withToken($token)
            ->getJson("/api/v1/work-logs?date_from={$yesterday}&date_to={$yesterday}&search=eskalasi")
            ->assertOk()
            ->assertJsonCount(1, 'data.work_logs');
    }

    public function test_manager_cannot_create_update_or_delete_work_logs(): void
    {
        $token = $this->issueJwt($this->manager);
        $sampleLog = WorkLog::firstOrFail();

        $this->withToken($token)
            ->postJson('/api/v1/work-logs', [
                'work_date' => now()->toDateString(),
                'hours_spent' => 2.0,
                'activity_description' => 'Manajer tidak boleh mencatat work log langsung.',
            ])
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        $this->withToken($token)
            ->putJson("/api/v1/work-logs/{$sampleLog->id}", [
                'hours_spent' => 3.0,
            ])
            ->assertForbidden()
            ->assertJsonPath('status', 'error');

        $this->withToken($token)
            ->deleteJson("/api/v1/work-logs/{$sampleLog->id}")
            ->assertForbidden()
            ->assertJsonPath('status', 'error');
    }

    public function test_admin_can_create_update_and_delete_work_log_and_rejects_mismatched_assignment(): void
    {
        $token = $this->issueJwt($this->admin);
        $emp3 = Employee::where('employee_code', 'EMP-003')->firstOrFail();
        $emp4 = Employee::where('employee_code', 'EMP-004')->firstOrFail();
        $emp4Assignment = TaskAssignment::where('employee_id', $emp4->id)->firstOrFail();

        // Mismatch between employee_id and task_assignment_id -> 409
        $this->withToken($token)
            ->postJson('/api/v1/work-logs', [
                'employee_id' => $emp3->id,
                'task_assignment_id' => $emp4Assignment->id,
                'work_date' => now()->toDateString(),
                'hours_spent' => 2.0,
                'activity_description' => 'Kombinasi pegawai dan penugasan tidak cocok.',
            ])
            ->assertConflict()
            ->assertJsonPath('status', 'error');

        // Valid admin creation for EMP-004 general activity (null assignment)
        $created = $this->withToken($token)
            ->postJson('/api/v1/work-logs', [
                'employee_id' => $emp4->id,
                'work_date' => now()->toDateString(),
                'hours_spent' => 2.5,
                'activity_description' => 'Sinkronisasi rapat koordinasi lintas tim operasional.',
            ]);

        $created->assertCreated()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.employee_id', $emp4->id);

        $logId = $created->json('data.id');

        $this->withToken($token)
            ->putJson("/api/v1/work-logs/{$logId}", [
                'hours_spent' => 3.0,
                'activity_description' => 'Pembaruan durasi rapat koordinasi lintas tim operasional.',
            ])
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->withToken($token)
            ->deleteJson("/api/v1/work-logs/{$logId}")
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseMissing('work_logs', ['id' => $logId]);
    }

    public function test_validation_rejects_invalid_work_log_payloads(): void
    {
        $token = $this->issueJwt($this->employee2);

        $this->withToken($token)
            ->postJson('/api/v1/work-logs', [
                'task_assignment_id' => 999999,
                'work_date' => '20-11-2026',
                'hours_spent' => 25,
                'activity_description' => 'Ok',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure([
                'data' => [
                    'errors' => ['task_assignment_id', 'work_date', 'hours_spent', 'activity_description'],
                ],
            ]);
    }

    public function test_work_log_cannot_be_recorded_or_moved_to_a_future_date(): void
    {
        $token = $this->issueJwt($this->employee1);
        $tomorrow = now()->addDay()->toDateString();

        $this->withToken($token)
            ->postJson('/api/v1/work-logs', [
                'work_date' => $tomorrow,
                'hours_spent' => 2,
                'activity_description' => 'Mencatat pekerjaan untuk hari esok harus ditolak.',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('data.errors.work_date.0', 'Tanggal kerja tidak boleh melebihi hari ini.');

        $ownLog = WorkLog::where('employee_id', $this->employee1->employee->id)->firstOrFail();

        $this->withToken($token)
            ->putJson("/api/v1/work-logs/{$ownLog->id}", [
                'work_date' => $tomorrow,
            ])
            ->assertUnprocessable()
            ->assertJsonStructure(['data' => ['errors' => ['work_date']]]);

        $this->assertNotSame($tomorrow, $ownLog->fresh()->work_date->format('Y-m-d'));
    }

    public function test_updating_work_log_hours_beyond_24_hours_per_day_is_rejected(): void
    {
        $token = $this->issueJwt($this->employee1);
        $today = now()->toDateString(); // EMP-003 already has 4.0h seeded on today

        $logId = $this->withToken($token)
            ->postJson('/api/v1/work-logs', [
                'work_date' => $today,
                'hours_spent' => 10,
                'activity_description' => 'Sesi kerja tambahan pada hari yang sama.',
            ])
            ->assertCreated()
            ->json('data.id');

        // 4h seeded + 21h updated = 25h, must be rejected
        $this->withToken($token)
            ->putJson("/api/v1/work-logs/{$logId}", ['hours_spent' => 21])
            ->assertConflict()
            ->assertJsonPath('status', 'error');

        $this->assertEquals(10.0, (float) WorkLog::findOrFail($logId)->hours_spent);

        // 4h seeded + 20h updated = exactly 24h, still allowed
        $this->withToken($token)
            ->putJson("/api/v1/work-logs/{$logId}", ['hours_spent' => 20])
            ->assertOk()
            ->assertJsonPath('data.hours_spent', '20.00');
    }

    public function test_work_log_cannot_be_dated_before_the_assignment_date(): void
    {
        $token = $this->issueJwt($this->employee1);
        $emp3 = $this->employee1->employee;

        $assignment = TaskAssignment::where('employee_id', $emp3->id)
            ->where('status', 'assigned')
            ->firstOrFail();
        $assignment->update(['assigned_at' => now()->subDays(3)->setTime(14, 0)]);

        $beforeAssignment = now()->subDays(4)->toDateString();
        $assignmentDay = now()->subDays(3)->toDateString();

        // Dated one day before the assignment: rejected, assignment stays 'assigned'
        $this->withToken($token)
            ->postJson('/api/v1/work-logs', [
                'task_assignment_id' => $assignment->id,
                'work_date' => $beforeAssignment,
                'hours_spent' => 2,
                'activity_description' => 'Pekerjaan sebelum tugas diberikan harus ditolak.',
            ])
            ->assertConflict()
            ->assertJsonPath('status', 'error');

        $this->assertDatabaseMissing('work_logs', [
            'task_assignment_id' => $assignment->id,
            'work_date' => $beforeAssignment,
        ]);
        $this->assertSame('assigned', $assignment->fresh()->status);

        // Same day as the assignment (even though assigned_at is 14:00): allowed
        $logId = $this->withToken($token)
            ->postJson('/api/v1/work-logs', [
                'task_assignment_id' => $assignment->id,
                'work_date' => $assignmentDay,
                'hours_spent' => 2,
                'activity_description' => 'Mulai mengerjakan tugas di hari penugasan.',
            ])
            ->assertCreated()
            ->json('data.id');

        // Moving the log to before the assignment date: rejected
        $this->withToken($token)
            ->putJson("/api/v1/work-logs/{$logId}", ['work_date' => $beforeAssignment])
            ->assertConflict()
            ->assertJsonPath('status', 'error');

        $this->assertSame($assignmentDay, WorkLog::findOrFail($logId)->work_date->format('Y-m-d'));

        // Linking an older unlinked log to the assignment: rejected
        $olderLogId = $this->withToken($token)
            ->postJson('/api/v1/work-logs', [
                'work_date' => $beforeAssignment,
                'hours_spent' => 1,
                'activity_description' => 'Catatan umum tanpa penugasan.',
            ])
            ->assertCreated()
            ->json('data.id');

        $this->withToken($token)
            ->putJson("/api/v1/work-logs/{$olderLogId}", ['task_assignment_id' => $assignment->id])
            ->assertConflict();

        $this->assertNull(WorkLog::findOrFail($olderLogId)->task_assignment_id);
    }
}
