<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi02DepartmentManagementDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi02DepartmentManagementDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_admin_creates_department_and_persists_after_reload(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');

            $this->visitWorkspaceRoute($browser, '/admin/departments', 'Rekayasa Perangkat Lunak')
                ->assertSee('ENG')
                ->assertSee('OPS')
                ->assertSee('HRD');

            $this->clickButtonByText($browser, 'Tambah Departemen');
            $browser->waitFor('#dept-code', 10);
            $this->setReactInputValue($browser, '#dept-code', 'FIN');
            $this->setReactInputValue($browser, '#dept-name', 'Keuangan & Akuntansi PBI02');
            $this->clickButtonByText($browser, 'Simpan Departemen', '[role="dialog"]');

            $browser->waitForText('Keuangan & Akuntansi PBI02', 15)
                ->assertSee('FIN');

            $this->assertPersistedAfterReload($browser, 'Keuangan & Akuntansi PBI02')
                ->assertSee('FIN');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_admin_searches_departments_case_insensitively_and_sees_empty_state(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/departments', 'Rekayasa Perangkat Lunak');

            $this->searchDataTable($browser, 'eng', 'Cari kode');
            $browser->waitForText('Rekayasa Perangkat Lunak', 10)
                ->assertDontSee('Operasional & Layanan');

            $this->searchDataTable($browser, 'ZZZ_TIDAK_ADA_PBI02', 'Cari kode');
            $browser->waitUntilMissingText('Rekayasa Perangkat Lunak', 10);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_admin_edits_and_deletes_unused_department(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/departments', 'Keuangan & Akuntansi PBI02');

            $this->openRowActionsMenu($browser, 'Aksi untuk Keuangan & Akuntansi PBI02', 'Keuangan & Akuntansi PBI02');
            $this->clickMenuItemByText($browser, 'Ubah');
            $browser->waitFor('#dept-name', 10);
            $this->setReactInputValue($browser, '#dept-name', 'Keuangan Strategis PBI02');
            $this->clickButtonByText($browser, 'Simpan Perubahan', '[role="dialog"]');

            $browser->waitForText('Keuangan Strategis PBI02', 15);
            $this->assertPersistedAfterReload($browser, 'Keuangan Strategis PBI02');

            $this->openRowActionsMenu($browser, 'Aksi untuk Keuangan Strategis PBI02', 'Keuangan Strategis PBI02');
            $this->clickMenuItemByText($browser, 'Hapus');
            $this->confirmDialogAction($browser, 'Hapus');
            $browser->waitUntilMissingText('Keuangan Strategis PBI02', 15);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_admin_cannot_delete_department_with_active_employees(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/departments', 'Rekayasa Perangkat Lunak');

            $this->openRowActionsMenu($browser, 'Aksi untuk Rekayasa Perangkat Lunak', 'Rekayasa Perangkat Lunak');
            $this->clickMenuItemByText($browser, 'Hapus');
            $this->confirmDialogAction($browser, 'Hapus');

            $browser->pause(1200)
                ->assertSee('Rekayasa Perangkat Lunak')
                ->assertSee('ENG');
        });
    }

    public function test_negative_admin_duplicate_department_code_is_rejected(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');

            $this->visitWorkspaceRoute($browser, '/admin/departments', 'Rekayasa Perangkat Lunak');
            $this->clickButtonByText($browser, 'Tambah Departemen');
            $browser->waitFor('#dept-code', 10);
            $this->setReactInputValue($browser, '#dept-code', 'ENG');
            $this->setReactInputValue($browser, '#dept-name', 'Duplikat Engineering');
            $this->clickButtonByText($browser, 'Simpan Departemen', '[role="dialog"]');

            $browser->waitFor('[role="dialog"] [role="alert"]', 10)
                ->assertVisible('#dept-code');
        });
    }

    public function test_negative_manager_is_read_only_and_employee_is_blocked_by_rbac(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/departments', 'Rekayasa Perangkat Lunak')
                ->assertDontSee('Tambah Departemen');

            $this->loginAsRole($browser, 'employee');
            $browser->visit('/admin/departments')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
