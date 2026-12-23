<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi17DecentWorkScoreDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi17DecentWorkScoreDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_manager_views_decent_work_score_on_dashboard_and_analytics_trends(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/dashboard', 'Decent Work Score')
                ->assertSee('Decent Work Score')
                ->assertSee('NFR-02');

            $this->visitWorkspaceRoute($browser, '/manager/analytics-trends', 'Decent Work Score')
                ->waitForText('Operasional & Layanan', 15)
                ->assertSee('ENG')
                ->assertSee('OPS');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_decent_work_score_uses_non_punitive_wording(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/dashboard', 'Decent Work Score')
                ->assertDontSee('Kinerja Buruk')
                ->assertDontSee('Pegawai Bermasalah');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_admin_views_decent_work_trends_without_private_comments(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/analytics-trends', 'Decent Work Score')
                ->assertDontSee('PRIVATE_DUSK_COMMENT_NFR02');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_employee_and_guest_are_blocked_from_decent_work_analytics(): void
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

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
