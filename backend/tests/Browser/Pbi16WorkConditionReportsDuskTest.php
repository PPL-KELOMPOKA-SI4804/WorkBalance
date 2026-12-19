<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi16WorkConditionReportsDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi16WorkConditionReportsDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_manager_and_admin_view_work_condition_reports_and_csv_export(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/reports', 'Unduh CSV')
                ->assertSee('Unduh CSV')
                ->assertSee('NFR-02');

            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/reports', 'Unduh CSV')
                ->assertSee('Unduh CSV');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_employee_and_guest_are_blocked_from_reports(): void
    {
        $this->browse(function (Browser $browser) {
            $this->resetBrowserSession($browser);
            $browser->visit('/manager/reports')
                ->waitForLocation('/login', 15)
                ->assertPathIs('/login');

            $this->loginAsRole($browser, 'employee');
            $browser->visit('/manager/reports')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $browser->visit('/admin/reports')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
