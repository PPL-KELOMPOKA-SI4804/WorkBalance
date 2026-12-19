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

    public function test_positive_manager_recalculates_workload_risk_with_non_punitive_labels_and_employee_views_summary(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/workload-risk', 'Hitung Ulang');
            $this->clickButtonByText($browser, 'Hitung Ulang');

            $browser->waitForText('Alya Permata', 15)
                ->assertDontSee('Kinerja Buruk')
                ->assertDontSee('Pegawai Bermasalah');

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/workload-risk', 'Alya Permata');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_employee_cannot_recalculate_or_access_manager_workload_risk(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/workload-risk', 'Alya Permata')
                ->assertDontSee('Hitung Ulang');

            $browser->visit('/manager/workload-risk')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
