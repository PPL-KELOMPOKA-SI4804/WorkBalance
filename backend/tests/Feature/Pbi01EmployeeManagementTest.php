<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Employee;
use App\Models\EmploymentType;
use App\Models\LeaveRequest;
use App\Models\Position;
use App\Models\UserAccount;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Pbi01EmployeeManagementTest extends TestCase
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

    public function test_auth_login_me_and_logout_flow(): void
    {
        $loginResponse = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@workbalance.id',
            'password' => 'password123',
        ]);

        $loginResponse->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.user.role', 'admin')
            ->assertJsonStructure([
                'status',
                'message',
                'data' => [
                    'token',
                    'access_token',
                    'refresh_token',
                    'token_type',
                    'expires_in',
                    'user' => ['id', 'email', 'role', 'employee'],
                ],
            ]);

        $token = $loginResponse->json('data.token');
        $refreshToken = $loginResponse->json('data.refresh_token');

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.user.email', 'admin@workbalance.id');

        $this->withToken($token)
            ->deleteJson('/api/v1/auth/logout', [
                'refresh_token' => $refreshToken,
            ])
            ->assertOk()
            ->assertJsonPath('status', 'success');

        // Verify JWT access & refresh tokens were revoked in blacklist and immediately rejected
        $this->assertDatabaseCount('jwt_revoked_tokens', 2);

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized();
    }

    public function test_public_register_and_inactive_login_rejection(): void
    {
        $registerResponse = $this->postJson('/api/v1/auth/register', [
            'email' => 'baru@workbalance.id',
            'password' => 'secret123',
            'role' => 'admin', // Public registration must ignore privilege escalation
        ]);

        $registerResponse->assertCreated()
            ->assertJsonPath('data.user.role', 'employee');

        UserAccount::where('email', 'baru@workbalance.id')->update(['is_active' => false]);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'baru@workbalance.id',
            'password' => 'secret123',
        ])->assertForbidden()
            ->assertJsonPath('status', 'error');

        $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@workbalance.id',
            'password' => 'wrong-password',
        ])->assertUnauthorized();
    }

    public function test_admin_can_perform_full_crud_on_employees_and_sync_account_status(): void
    {
        $department = Department::where('code', 'ENG')->firstOrFail();
        $position = Position::where('title', 'Senior Software Engineer')->firstOrFail();
        $employmentType = EmploymentType::where('name', 'Tetap (PKWTT)')->firstOrFail();

        $token = $this->issueJwt($this->admin);

        // List with summary
        $this->withToken($token)
            ->getJson('/api/v1/employees')
            ->assertOk()
            ->assertJsonPath('data.summary.total', 5)
            ->assertJsonPath('data.summary.active', 5)
            ->assertJsonPath('data.summary.inactive', 0)
            ->assertJsonPath('data.summary.employment_types_count', 3);

        // Create employee + linked user account
        $createResponse = $this->withToken($token)
            ->postJson('/api/v1/employees', [
                'employee_code' => 'EMP-099',
                'full_name' => 'Dina Maharani',
                'department_id' => $department->id,
                'position_id' => $position->id,
                'employment_type_id' => $employmentType->id,
                'join_date' => '2026-11-01',
                'status' => 'active',
                'email' => 'dina@workbalance.id',
                'password' => 'password123',
                'role' => 'employee',
            ]);

        $createResponse->assertCreated()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.employee_code', 'EMP-099')
            ->assertJsonPath('data.user_account.email', 'dina@workbalance.id')
            ->assertJsonPath('data.user_account.is_active', true);

        $createdEmployeeId = $createResponse->json('data.id');
        $createdAccountId = $createResponse->json('data.user_account.id');

        // Duplicate employee_code or email must fail validation (422)
        $this->withToken($token)
            ->postJson('/api/v1/employees', [
                'employee_code' => 'EMP-099',
                'full_name' => 'Duplikat',
                'department_id' => $department->id,
                'position_id' => $position->id,
                'employment_type_id' => $employmentType->id,
                'join_date' => '2026-11-01',
                'email' => 'dina@workbalance.id',
            ])->assertUnprocessable()
            ->assertJsonPath('status', 'error');

        // Search filter
        $this->withToken($token)
            ->getJson('/api/v1/employees?search=Maharani')
            ->assertOk()
            ->assertJsonCount(1, 'data.employees')
            ->assertJsonPath('data.employees.0.employee_code', 'EMP-099');

        // Update employee status to inactive -> must sync user_accounts.is_active = false
        $this->withToken($token)
            ->putJson("/api/v1/employees/{$createdEmployeeId}", [
                'full_name' => 'Dina Maharani Putri',
                'status' => 'inactive',
            ])->assertOk()
            ->assertJsonPath('data.full_name', 'Dina Maharani Putri')
            ->assertJsonPath('data.status', 'inactive')
            ->assertJsonPath('data.user_account.is_active', false);

        $this->assertDatabaseHas('user_accounts', [
            'id' => $createdAccountId,
            'is_active' => 0,
        ]);

        // Delete employee and linked account
        $this->withToken($token)
            ->deleteJson("/api/v1/employees/{$createdEmployeeId}")
            ->assertOk();

        $this->assertDatabaseMissing('employees', ['id' => $createdEmployeeId]);
        $this->assertDatabaseMissing('user_accounts', ['id' => $createdAccountId]);
    }

    public function test_admin_cannot_delete_employee_managing_a_department(): void
    {
        $token = $this->issueJwt($this->admin);
        $managerEmployee = Employee::where('employee_code', 'EMP-002')->firstOrFail();

        $this->withToken($token)
            ->deleteJson("/api/v1/employees/{$managerEmployee->id}")
            ->assertConflict()
            ->assertJsonPath('status', 'error');
    }

    public function test_admin_crud_employment_types_and_restrict_delete_guard(): void
    {
        $token = $this->issueJwt($this->admin);

        // List seeded employment types
        $this->withToken($token)
            ->getJson('/api/v1/employment-types')
            ->assertOk()
            ->assertJsonCount(3, 'data');

        // Create unused employment type
        $createResponse = $this->withToken($token)
            ->postJson('/api/v1/employment-types', [
                'name' => 'Paruh Waktu (Part-Time)',
                'work_days_per_week' => 5,
                'normal_weekly_hours' => 25,
            ]);

        $createResponse->assertCreated()
            ->assertJsonPath('data.name', 'Paruh Waktu (Part-Time)')
            ->assertJsonPath('data.normal_weekly_hours', 25);

        $newTypeId = $createResponse->json('data.id');

        // Invalid work_days_per_week must return 422
        $this->withToken($token)
            ->postJson('/api/v1/employment-types', [
                'name' => 'Invalid Days',
                'work_days_per_week' => 7,
                'normal_weekly_hours' => 40,
            ])->assertUnprocessable();

        // Update newly created type
        $this->withToken($token)
            ->putJson("/api/v1/employment-types/{$newTypeId}", [
                'name' => 'Paruh Waktu Fleksibel',
                'work_days_per_week' => 6,
                'normal_weekly_hours' => 30,
            ])->assertOk()
            ->assertJsonPath('data.work_days_per_week', 6);

        // Delete referenced employment type must fail with 409 Conflict (restrictOnDelete)
        $usedType = EmploymentType::where('name', 'Tetap (PKWTT)')->firstOrFail();
        $this->withToken($token)
            ->deleteJson("/api/v1/employment-types/{$usedType->id}")
            ->assertConflict()
            ->assertJsonPath('status', 'error');

        // Delete unused employment type succeeds
        $this->withToken($token)
            ->deleteJson("/api/v1/employment-types/{$newTypeId}")
            ->assertOk();

        $this->assertDatabaseMissing('employment_types', ['id' => $newTypeId]);
    }

    public function test_rbac_guest_is_unauthenticated(): void
    {
        $this->getJson('/api/v1/employees')->assertUnauthorized();
        $this->postJson('/api/v1/employees', [])->assertUnauthorized();
    }

    public function test_rbac_manager_has_read_only_access(): void
    {
        $department = Department::firstOrFail();
        $position = Position::firstOrFail();
        $employmentType = EmploymentType::firstOrFail();

        $managerToken = $this->issueJwt($this->manager);

        $this->withToken($managerToken)->getJson('/api/v1/employees')->assertOk();
        $this->withToken($managerToken)->getJson('/api/v1/employment-types')->assertOk();
        $this->withToken($managerToken)->getJson('/api/v1/departments')->assertOk();
        $this->withToken($managerToken)->getJson('/api/v1/positions')->assertOk();

        $this->withToken($managerToken)->postJson('/api/v1/employees', [
            'employee_code' => 'EMP-900',
            'full_name' => 'Blocked Manager Create',
            'department_id' => $department->id,
            'position_id' => $position->id,
            'employment_type_id' => $employmentType->id,
            'join_date' => '2026-11-19',
        ])->assertForbidden();

        $this->withToken($managerToken)->putJson('/api/v1/employees/1', [
            'full_name' => 'Blocked Update',
        ])->assertForbidden();

        $this->withToken($managerToken)->deleteJson('/api/v1/employees/3')->assertForbidden();

        $this->withToken($managerToken)->postJson('/api/v1/employment-types', [
            'name' => 'Blocked Type',
            'work_days_per_week' => 5,
            'normal_weekly_hours' => 40,
        ])->assertForbidden();
    }

    public function test_rbac_employee_is_forbidden_from_master_management(): void
    {
        $employeeToken = $this->issueJwt($this->employeeUser);

        $this->withToken($employeeToken)->getJson('/api/v1/employees')->assertForbidden();
        $this->withToken($employeeToken)->getJson('/api/v1/employment-types')->assertForbidden();
        $this->withToken($employeeToken)->postJson('/api/v1/employees', [])->assertForbidden();
        $this->withToken($employeeToken)->deleteJson('/api/v1/employees/1')->assertForbidden();
    }

    public function test_admin_cannot_delete_deactivate_or_demote_own_account(): void
    {
        $token = $this->issueJwt($this->admin);
        $adminEmployee = Employee::where('user_account_id', $this->admin->id)->firstOrFail();

        $this->withToken($token)
            ->deleteJson("/api/v1/employees/{$adminEmployee->id}")
            ->assertConflict()
            ->assertJsonPath('status', 'error');

        $this->withToken($token)
            ->putJson("/api/v1/employees/{$adminEmployee->id}", [
                'status' => 'inactive',
            ])
            ->assertConflict()
            ->assertJsonPath('status', 'error');

        $this->withToken($token)
            ->putJson("/api/v1/employees/{$adminEmployee->id}", [
                'role' => 'manager',
            ])
            ->assertConflict()
            ->assertJsonPath('status', 'error');

        $this->assertDatabaseHas('employees', [
            'id' => $adminEmployee->id,
            'status' => 'active',
        ]);
        $this->assertDatabaseHas('user_accounts', [
            'id' => $this->admin->id,
            'role' => 'admin',
            'is_active' => 1,
        ]);
    }

    public function test_employee_mass_assignment_cannot_hijack_user_account_id(): void
    {
        $department = Department::where('code', 'ENG')->firstOrFail();
        $position = Position::where('title', 'Senior Software Engineer')->firstOrFail();
        $employmentType = EmploymentType::where('name', 'Tetap (PKWTT)')->firstOrFail();

        $token = $this->issueJwt($this->admin);

        $response = $this->withToken($token)
            ->postJson('/api/v1/employees', [
                'employee_code' => 'EMP-MASS-01',
                'full_name' => 'Mass Assignment Probe',
                'department_id' => $department->id,
                'position_id' => $position->id,
                'employment_type_id' => $employmentType->id,
                'join_date' => '2026-11-05',
                'user_account_id' => $this->admin->id,
            ]);

        $response->assertCreated()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.user_account_id', null);

        $this->assertDatabaseHas('employees', [
            'id' => $response->json('data.id'),
            'user_account_id' => null,
        ]);
    }

    public function test_employee_validation_normalizes_email_and_requires_password_for_new_account(): void
    {
        $department = Department::where('code', 'ENG')->firstOrFail();
        $position = Position::where('title', 'Senior Software Engineer')->firstOrFail();
        $employmentType = EmploymentType::where('name', 'Tetap (PKWTT)')->firstOrFail();

        $token = $this->issueJwt($this->admin);

        // Creating an employee with email but no password must return 422
        $this->withToken($token)
            ->postJson('/api/v1/employees', [
                'employee_code' => 'EMP-VAL-01',
                'full_name' => 'Missing Password',
                'department_id' => $department->id,
                'position_id' => $position->id,
                'employment_type_id' => $employmentType->id,
                'join_date' => '2026-11-10',
                'email' => 'missing.pass@workbalance.id',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure(['status', 'message', 'data' => ['errors' => ['password']]]);

        // Creating an employee without email succeeds, then provisioning email on update requires password
        $withoutAccount = $this->withToken($token)
            ->postJson('/api/v1/employees', [
                'employee_code' => 'EMP-VAL-02',
                'full_name' => 'Provision Later',
                'department_id' => $department->id,
                'position_id' => $position->id,
                'employment_type_id' => $employmentType->id,
                'join_date' => '2026-11-10',
            ])
            ->assertCreated();

        $empId = $withoutAccount->json('data.id');

        $this->withToken($token)
            ->putJson("/api/v1/employees/{$empId}", [
                'email' => '  Late.Account@WorkBalance.ID  ',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure(['status', 'message', 'data' => ['errors' => ['password']]]);

        // Provisioning with valid password normalizes email to lowercase & trimmed
        $this->withToken($token)
            ->putJson("/api/v1/employees/{$empId}", [
                'email' => '  Late.Account@WorkBalance.ID  ',
                'password' => 'StrongPass123!',
            ])
            ->assertOk()
            ->assertJsonPath('data.user_account.email', 'late.account@workbalance.id');
    }

    public function test_admin_cannot_delete_employee_with_operational_history(): void
    {
        $department = Department::where('code', 'OPS')->firstOrFail();
        $position = Position::where('title', 'Operations Specialist')->firstOrFail();
        $employmentType = EmploymentType::where('name', 'Tetap (PKWTT)')->firstOrFail();

        $token = $this->issueJwt($this->admin);

        $createRes = $this->withToken($token)
            ->postJson('/api/v1/employees', [
                'employee_code' => 'EMP-HIST-01',
                'full_name' => 'Karyawan Dengan Riwayat',
                'department_id' => $department->id,
                'position_id' => $position->id,
                'employment_type_id' => $employmentType->id,
                'join_date' => '2026-10-01',
            ])
            ->assertCreated();

        $empId = $createRes->json('data.id');

        LeaveRequest::create([
            'employee_id' => $empId,
            'leave_type' => 'annual',
            'start_date' => '2026-11-15',
            'end_date' => '2026-11-16',
            'total_hours' => 16,
            'reason' => 'Cuti tahunan',
            'status' => 'approved',
        ]);

        $this->withToken($token)
            ->deleteJson("/api/v1/employees/{$empId}")
            ->assertConflict()
            ->assertJsonPath('status', 'error');

        $this->assertDatabaseHas('employees', ['id' => $empId]);
    }

    public function test_employee_and_employment_type_query_and_payload_validation(): void
    {
        $department = Department::where('code', 'ENG')->firstOrFail();
        $position = Position::where('title', 'Senior Software Engineer')->firstOrFail();
        $employmentType = EmploymentType::where('name', 'Tetap (PKWTT)')->firstOrFail();

        $token = $this->issueJwt($this->admin);

        // Invalid query params on index
        $this->withToken($token)
            ->getJson('/api/v1/employees?status=suspended&department_id=abc')
            ->assertUnprocessable()
            ->assertJsonPath('status', 'error')
            ->assertJsonStructure(['status', 'message', 'data' => ['errors' => ['status', 'department_id']]]);

        // Invalid join_date format
        $this->withToken($token)
            ->postJson('/api/v1/employees', [
                'employee_code' => 'EMP-DATE-01',
                'full_name' => 'Format Tanggal Salah',
                'department_id' => $department->id,
                'position_id' => $position->id,
                'employment_type_id' => $employmentType->id,
                'join_date' => '2026/11/01',
            ])
            ->assertUnprocessable()
            ->assertJsonStructure(['status', 'message', 'data' => ['errors' => ['join_date']]]);

        // Whitespace-padded duplicate employment type name
        $this->withToken($token)
            ->postJson('/api/v1/employment-types', [
                'name' => '  Tetap   (PKWTT)  ',
                'work_days_per_week' => 5,
                'normal_weekly_hours' => 40,
            ])
            ->assertUnprocessable()
            ->assertJsonStructure(['status', 'message', 'data' => ['errors' => ['name']]]);
    }

    public function test_rbac_matrix_covers_detail_update_and_employment_type_endpoints(): void
    {
        $employeeToken = $this->issueJwt($this->employeeUser);
        $managerToken = $this->issueJwt($this->manager);
        $targetEmployee = Employee::where('employee_code', 'EMP-003')->firstOrFail();
        $usedType = EmploymentType::where('name', 'Tetap (PKWTT)')->firstOrFail();

        // Guest (401)
        $this->getJson('/api/v1/employment-types')->assertUnauthorized();
        $this->getJson("/api/v1/employees/{$targetEmployee->id}")->assertUnauthorized();
        $this->putJson("/api/v1/employees/{$targetEmployee->id}", [])->assertUnauthorized();
        $this->deleteJson("/api/v1/employees/{$targetEmployee->id}")->assertUnauthorized();

        // Employee (403)
        $this->withToken($employeeToken)->getJson("/api/v1/employees/{$targetEmployee->id}")->assertForbidden();
        $this->withToken($employeeToken)->putJson("/api/v1/employees/{$targetEmployee->id}", ['full_name' => 'Denied'])->assertForbidden();
        $this->withToken($employeeToken)->putJson("/api/v1/employment-types/{$usedType->id}", ['name' => 'Denied'])->assertForbidden();
        $this->withToken($employeeToken)->deleteJson("/api/v1/employment-types/{$usedType->id}")->assertForbidden();

        // Manager read-only (200 on GET detail, 403 on write employment types)
        $this->withToken($managerToken)->getJson("/api/v1/employees/{$targetEmployee->id}")->assertOk()->assertJsonPath('status', 'success');
        $this->withToken($managerToken)->putJson("/api/v1/employment-types/{$usedType->id}", ['name' => 'Denied'])->assertForbidden();
        $this->withToken($managerToken)->deleteJson("/api/v1/employment-types/{$usedType->id}")->assertForbidden();
    }

    public function test_employee_search_escapes_sql_like_wildcards(): void
    {
        $department = Department::where('code', 'ENG')->firstOrFail();
        $position = Position::where('title', 'Senior Software Engineer')->firstOrFail();
        $employmentType = EmploymentType::where('name', 'Tetap (PKWTT)')->firstOrFail();

        $token = $this->issueJwt($this->admin);

        // '%' and '_' alone must NOT act as wildcards matching all employees
        $this->withToken($token)
            ->getJson('/api/v1/employees?search='.urlencode('%'))
            ->assertOk()
            ->assertJsonCount(0, 'data.employees');

        $this->withToken($token)
            ->getJson('/api/v1/employees?search='.urlencode('___'))
            ->assertOk()
            ->assertJsonCount(0, 'data.employees');

        // Literal '%' and '_' in an employee record must still be matched accurately
        $this->withToken($token)
            ->postJson('/api/v1/employees', [
                'employee_code' => 'EMP_SPEC-1',
                'full_name' => 'Adi Target 100%',
                'department_id' => $department->id,
                'position_id' => $position->id,
                'employment_type_id' => $employmentType->id,
                'join_date' => '2026-11-12',
            ])
            ->assertCreated();

        $this->withToken($token)
            ->getJson('/api/v1/employees?search='.urlencode('100%'))
            ->assertOk()
            ->assertJsonCount(1, 'data.employees')
            ->assertJsonPath('data.employees.0.employee_code', 'EMP_SPEC-1');

        $this->withToken($token)
            ->getJson('/api/v1/employees?search='.urlencode('EMP_SPEC'))
            ->assertOk()
            ->assertJsonCount(1, 'data.employees')
            ->assertJsonPath('data.employees.0.employee_code', 'EMP_SPEC-1');
    }
}
