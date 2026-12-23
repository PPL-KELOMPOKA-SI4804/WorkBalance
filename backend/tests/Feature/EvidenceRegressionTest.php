<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Employee;
use App\Models\SafetyIncident;
use App\Models\UserAccount;
use App\Services\Dashboard\ManagerDashboardDataLoader;
use App\Services\JwtService;
use App\Services\Workload\WorkloadPeriodContext;
use Carbon\Carbon;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EvidenceRegressionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_analytics_trends_does_not_overflow_february_on_day_31(): void
    {
        Carbon::setTestNow('2026-03-31 12:00:00');

        try {
            $manager = UserAccount::where('email', 'manager@workbalance.id')->firstOrFail();
            $token = app(JwtService::class)->issueTokenPair($manager)['access_token'];

            $response = $this->withHeader('Authorization', 'Bearer '.$token)
                ->getJson('/api/v1/analytics/trends?period_from=2026-02&period_to=2026-02');

            $response->assertOk()
                ->assertJsonPath('status', 'success')
                ->assertJsonPath('data.summary.latest_period', '2026-02');
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_manager_dashboard_loader_filters_exact_february_incidents_on_day_31(): void
    {
        Carbon::setTestNow('2026-03-31 12:00:00');

        try {
            $eng = Department::where('code', 'ENG')->firstOrFail();
            $emp = Employee::where('department_id', $eng->id)->firstOrFail();

            SafetyIncident::where('department_id', $eng->id)->delete();

            SafetyIncident::create([
                'reported_by' => $emp->id,
                'department_id' => $eng->id,
                'incident_date' => '2026-02-15',
                'location' => 'Ruang Uji Februari',
                'severity' => 'minor',
                'description' => 'Insiden dalam bulan Februari.',
                'status' => 'reported',
            ]);

            SafetyIncident::create([
                'reported_by' => $emp->id,
                'department_id' => $eng->id,
                'incident_date' => '2026-03-02',
                'location' => 'Ruang Uji Maret',
                'severity' => 'severe',
                'description' => 'Insiden di luar bulan Februari.',
                'status' => 'reported',
            ]);

            $empIds = Employee::where('department_id', $eng->id)->pluck('id')->all();
            $inputs = app(ManagerDashboardDataLoader::class)->loadDecentWorkInputs($empIds, '2026-02', $eng->id);

            $this->assertCount(1, $inputs['incidents']);
            $this->assertSame('minor', $inputs['incidents']->first()->severity);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_workload_period_context_resolves_february_week_on_day_31(): void
    {
        Carbon::setTestNow('2026-03-31 12:00:00');

        try {
            [$periodWeek, $periodMonth, $weekStart] = WorkloadPeriodContext::resolveWeekWindow(null, '2026-02');

            $this->assertSame('2026-02', $periodMonth);
            $this->assertSame('2026-02-23', $weekStart->toDateString());
            $this->assertSame('2026-W09', $periodWeek);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_postgres_and_cors_production_config_defaults_are_safe(): void
    {
        $this->assertSame('require', config('database.connections.pgsql.sslmode'));
        $this->assertNotEmpty(config('database.connections.pgsql.search_path'));
        $this->assertContains('Content-Disposition', config('cors.exposed_headers'));
    }
}
