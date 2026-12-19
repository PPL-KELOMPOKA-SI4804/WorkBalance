<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi12PositionManagementDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi12PositionManagementDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_admin_views_and_creates_position(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');

            $this->visitWorkspaceRoute($browser, '/admin/positions', 'Engineering Manager')
                ->assertSee('HR Administrator');

            $this->clickButtonByText($browser, 'Tambah Jabatan');
            $browser->waitFor('#pos-title', 10);
            $this->setReactInputValue($browser, '#pos-title', 'QA Automation Engineer PBI12');
            $this->setReactInputValue($browser, '#pos-level', 'Middle');
            $this->clickButtonByText($browser, 'Simpan Jabatan', '[role="dialog"]');

            $browser->waitForText('QA Automation Engineer PBI12', 15)
                ->assertSee('QA Automation Engineer PBI12');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_admin_empty_position_submission_shows_validation_alert(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');

            $this->visitWorkspaceRoute($browser, '/admin/positions', 'Engineering Manager');
            $this->clickButtonByText($browser, 'Tambah Jabatan');
            $browser->waitFor('#pos-title', 10);
            $this->submitFormBypassingHtmlValidation($browser);

            $browser->waitFor('[role="dialog"] [role="alert"]', 10)
                ->assertVisible('#pos-title');
        });
    }

    public function test_negative_manager_is_read_only_and_employee_is_blocked_by_rbac(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/positions', 'Engineering Manager')
                ->assertDontSee('Tambah Jabatan');

            $this->loginAsRole($browser, 'employee');
            $browser->visit('/admin/positions')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
