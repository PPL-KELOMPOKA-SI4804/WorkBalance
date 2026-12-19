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

    public function test_positive_admin_views_and_creates_department(): void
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

            $this->assertNoSevereConsoleErrors($browser);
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
