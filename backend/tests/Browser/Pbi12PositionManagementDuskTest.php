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

    public function test_positive_admin_creates_position_and_persists_after_reload(): void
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

            $browser->waitForText('QA Automation Engineer PBI12', 15);
            $this->assertPersistedAfterReload($browser, 'QA Automation Engineer PBI12');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_admin_searches_positions_and_sees_empty_state(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/positions', 'Engineering Manager');

            $this->searchDataTable($browser, 'engineering', 'Cari jabatan');
            $browser->waitForText('Engineering Manager', 10)
                ->assertDontSee('HR Administrator');

            $this->searchDataTable($browser, 'ZZZ_TIDAK_ADA_PBI12', 'Cari jabatan');
            $browser->waitUntilMissingText('Engineering Manager', 10);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_admin_edits_and_deletes_unused_position(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/positions', 'QA Automation Engineer PBI12');

            $this->openRowActionsMenu($browser, 'Aksi untuk QA Automation Engineer PBI12', 'QA Automation Engineer PBI12');
            $this->clickMenuItemByText($browser, 'Ubah');
            $browser->waitFor('#pos-title', 10);
            $this->setReactInputValue($browser, '#pos-title', 'SDET Lead PBI12');
            $this->clickButtonByText($browser, 'Simpan Perubahan', '[role="dialog"]');

            $browser->waitForText('SDET Lead PBI12', 15);
            $this->assertPersistedAfterReload($browser, 'SDET Lead PBI12');

            $this->openRowActionsMenu($browser, 'Aksi untuk SDET Lead PBI12', 'SDET Lead PBI12');
            $this->clickMenuItemByText($browser, 'Hapus');
            $this->confirmDialogAction($browser, 'Hapus');
            $browser->waitUntilMissingText('SDET Lead PBI12', 15);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_admin_cannot_delete_position_in_use_by_active_employee(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/positions', 'Engineering Manager');

            $this->openRowActionsMenu($browser, 'Aksi untuk Engineering Manager', 'Engineering Manager');
            $this->clickMenuItemByText($browser, 'Hapus');
            $this->confirmDialogAction($browser, 'Hapus');

            $browser->pause(1200)
                ->assertSee('Engineering Manager');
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
