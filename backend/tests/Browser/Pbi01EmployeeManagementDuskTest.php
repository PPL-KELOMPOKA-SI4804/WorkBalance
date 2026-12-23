<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi01EmployeeManagementDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi01EmployeeManagementDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_admin_creates_employee_persists_after_reload_and_views_employment_types(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');

            $this->visitWorkspaceRoute($browser, '/admin/employees', 'Alya Permata')
                ->assertSee('EMP-003')
                ->assertSee('Tambah Pegawai');

            $this->clickButtonByText($browser, 'Tambah Pegawai');
            $browser->waitFor('#emp-code', 10);
            $this->setReactInputValue($browser, '#emp-code', 'EMP-901');
            $this->setReactInputValue($browser, '#emp-full-name', 'Dusk Pegawai PBI01');
            $this->selectRadixOption($browser, '#emp-department', 'Rekayasa Perangkat Lunak');
            $this->selectRadixOption($browser, '#emp-position', 'Senior Software Engineer');
            $this->selectRadixOption($browser, '#emp-type', 'Tetap (PKWTT)');
            $this->clickButtonByText($browser, 'Simpan Pegawai', '[role="dialog"]');

            $browser->waitForText('Dusk Pegawai PBI01', 15)
                ->assertSee('EMP-901');

            $this->assertPersistedAfterReload($browser, 'Dusk Pegawai PBI01')
                ->assertSee('EMP-901');

            $browser->visit('/admin/employees?tab=employment-types')
                ->waitForText('Tetap (PKWTT)', 15)
                ->assertSee('Magang / Shift')
                ->assertSee('40');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_admin_searches_employees_case_insensitively_and_sees_empty_state(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/employees', 'Alya Permata');

            $this->searchDataTable($browser, 'alya', 'Cari nama');
            $browser->waitForText('Alya Permata', 10)
                ->assertDontSee('Bima Wijaya');

            $this->searchDataTable($browser, 'ZZZ_TIDAK_ADA_PBI01', 'Cari nama');
            $browser->waitUntilMissingText('Alya Permata', 10)
                ->assertDontSee('EMP-003');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_admin_edits_created_employee_and_persists_after_reload(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/employees', 'Dusk Pegawai PBI01');

            $this->openRowActionsMenu($browser, 'Aksi untuk Dusk Pegawai PBI01', 'Dusk Pegawai PBI01');
            $this->clickMenuItemByText($browser, 'Ubah');
            $browser->waitFor('#emp-full-name', 10);
            $this->setReactInputValue($browser, '#emp-full-name', 'Dusk Pegawai PBI01 Diperbarui');
            $this->clickButtonByText($browser, 'Simpan Perubahan', '[role="dialog"]');

            $browser->waitForText('Dusk Pegawai PBI01 Diperbarui', 15);
            $this->assertPersistedAfterReload($browser, 'Dusk Pegawai PBI01 Diperbarui');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_admin_duplicate_employee_code_is_rejected(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');

            $this->visitWorkspaceRoute($browser, '/admin/employees', 'Alya Permata');
            $this->clickButtonByText($browser, 'Tambah Pegawai');
            $browser->waitFor('#emp-code', 10);
            $this->setReactInputValue($browser, '#emp-code', 'EMP-003');
            $this->setReactInputValue($browser, '#emp-full-name', 'Duplikat Pegawai');
            $this->selectRadixOption($browser, '#emp-department', 'Rekayasa Perangkat Lunak');
            $this->selectRadixOption($browser, '#emp-position', 'Senior Software Engineer');
            $this->selectRadixOption($browser, '#emp-type', 'Tetap (PKWTT)');
            $this->clickButtonByText($browser, 'Simpan Pegawai', '[role="dialog"]');

            $browser->waitFor('[role="dialog"] [role="alert"]', 10)
                ->assertVisible('#emp-code');
        });
    }

    public function test_negative_admin_empty_employee_form_is_rejected(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/employees', 'Alya Permata');
            $this->clickButtonByText($browser, 'Tambah Pegawai');
            $browser->waitFor('#emp-code', 10);
            $this->submitFormBypassingHtmlValidation($browser);

            $browser->waitFor('[role="dialog"] [role="alert"]', 10)
                ->assertVisible('#emp-code');
        });
    }

    public function test_negative_manager_is_read_only_and_employee_is_blocked_by_rbac(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/employees', 'Alya Permata')
                ->assertDontSee('Tambah Pegawai');

            $this->loginAsRole($browser, 'employee');
            $browser->visit('/admin/employees')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
