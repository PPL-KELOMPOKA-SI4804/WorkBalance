<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi10ManagerDashboardDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi10ManagerDashboardDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_manager_and_employee_dashboards_render_key_metrics(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/dashboard', 'Prioritas Redistribusi')
                ->assertSee('Workload Risk Tim')
                ->assertSee('Decent Work Score')
                ->assertSee('Survei Agregat')
                ->assertSee('NFR-02');

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/dashboard', 'Catat Log')
                ->assertSee('Catat Log');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_employee_and_guest_are_blocked_from_manager_dashboard(): void
    {
        $this->browse(function (Browser $browser) {
            $this->resetBrowserSession($browser);
            $browser->visit('/manager/dashboard')
                ->waitForLocation('/login', 15)
                ->assertPathIs('/login');

            $this->loginAsRole($browser, 'employee');
            $browser->visit('/manager/dashboard')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $browser->visit('/admin/dashboard')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
