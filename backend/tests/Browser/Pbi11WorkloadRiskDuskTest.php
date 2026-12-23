<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi11WorkloadRiskDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi11WorkloadRiskDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_manager_recalculates_workload_risk_with_non_punitive_labels(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/workload-risk', 'Hitung Ulang');
            $this->clickButtonByText($browser, 'Hitung Ulang');

            $browser->waitForText('Alya Permata', 15)
                ->assertDontSee('Kinerja Buruk')
                ->assertDontSee('Pegawai Bermasalah');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_searches_workload_risk_and_sees_empty_state(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/workload-risk', 'Alya Permata');

            $this->searchDataTable($browser, 'alya', 'Cari');
            $browser->waitForText('Alya Permata', 10);

            $this->searchDataTable($browser, 'ZZZ_TIDAK_ADA_PBI11', 'Cari');
            $browser->waitUntilMissingText('Alya Permata', 10);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_opens_employee_workload_risk_detail_sheet(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/workload-risk', 'Alya Permata');

            $browser->script("const row = Array.from(document.querySelectorAll('tbody tr')).find((r) => (r.textContent || '').includes('Alya Permata')); if (row) row.click();");
            $browser->waitFor('[role="dialog"]', 10)
                ->assertSee('Alya Permata');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_employee_views_personal_workload_risk_summary(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/workload-risk', 'Alya Permata')
                ->assertDontSee('Hitung Ulang');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_employee_is_blocked_from_manager_and_admin_workload_risk(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');
            $browser->visit('/manager/workload-risk')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $browser->visit('/admin/workload-risk')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
