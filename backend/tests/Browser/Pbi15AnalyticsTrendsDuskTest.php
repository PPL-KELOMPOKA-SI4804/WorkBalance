<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi15AnalyticsTrendsDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi15AnalyticsTrendsDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_manager_and_admin_view_department_analytics_trends(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/analytics-trends', 'Matriks Perbandingan Tren Departemen')
                ->waitForText('Operasional & Layanan', 15)
                ->assertSee('ENG')
                ->assertSee('OPS');

            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/analytics-trends', 'Matriks Perbandingan Tren Departemen');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_toggles_trend_granularity_monthly_and_weekly(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/analytics-trends', 'Matriks Perbandingan Tren Departemen');

            $this->clickButtonByText($browser, 'Mingguan');
            $browser->pause(500)
                ->assertSee('Mingguan');

            $this->clickButtonByText($browser, 'Bulanan');
            $browser->pause(500)
                ->assertSee('Bulanan');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_opens_department_six_dimension_detail_sheet(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/analytics-trends', 'Operasional & Layanan');

            $browser->script("const row = Array.from(document.querySelectorAll('tbody tr')).find((r) => (r.textContent || '').includes('Operasional & Layanan')); if (row) row.click();");
            $browser->waitFor('[role="dialog"]', 10)
                ->assertSee('Operasional & Layanan');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_sees_navigation_link_to_reports(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/analytics-trends', 'Matriks Perbandingan Tren Departemen')
                ->assertSee('Laporan');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_employee_and_guest_are_blocked_from_analytics_trends(): void
    {
        $this->browse(function (Browser $browser) {
            $this->resetBrowserSession($browser);
            $browser->visit('/manager/analytics-trends')
                ->waitForLocation('/login', 15)
                ->assertPathIs('/login');

            $this->loginAsRole($browser, 'employee');
            $browser->visit('/manager/analytics-trends')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $browser->visit('/admin/analytics-trends')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
