<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

class MasterDataDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_pbi01_admin_manages_employees_and_employment_types_while_manager_is_read_only(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');

            $this->visitWorkspaceRoute($browser, '/admin/employees', 'Alya Permata')
                ->assertSee('EMP-003')
                ->assertSee('Tambah Pegawai');

            $this->clickButtonByText($browser, 'Tambah Pegawai');
            $browser->waitFor('#emp-code', 10);
            $this->setReactInputValue($browser, '#emp-code', 'EMP-901');
            $this->setReactInputValue($browser, '#emp-full-name', 'Dusk Test Pegawai');
            $this->selectRadixOption($browser, '#emp-department', 'Rekayasa Perangkat Lunak');
            $this->selectRadixOption($browser, '#emp-position', 'Senior Software Engineer');
            $this->selectRadixOption($browser, '#emp-type', 'Tetap (PKWTT)');
            $this->clickButtonByText($browser, 'Simpan Pegawai', '[role="dialog"]');

            $browser->waitForText('Dusk Test Pegawai', 15)
                ->assertSee('EMP-901');

            $browser->visit('/admin/employees?tab=employment-types')
                ->waitForText('Tetap (PKWTT)', 15)
                ->assertSee('Magang / Shift')
                ->assertSee('40');

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/employees', 'Alya Permata')
                ->assertDontSee('Tambah Pegawai');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_pbi02_admin_views_and_creates_department(): void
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
            $this->setReactInputValue($browser, '#dept-name', 'Keuangan & Akuntansi');
            $this->clickButtonByText($browser, 'Simpan Departemen', '[role="dialog"]');

            $browser->waitForText('Keuangan & Akuntansi', 15)
                ->assertSee('FIN');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_pbi12_admin_views_and_creates_position(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');

            $this->visitWorkspaceRoute($browser, '/admin/positions', 'Engineering Manager')
                ->assertSee('HR Administrator');

            $this->clickButtonByText($browser, 'Tambah Jabatan');
            $browser->waitFor('#pos-title', 10);
            $this->setReactInputValue($browser, '#pos-title', 'QA Automation Engineer');
            $this->setReactInputValue($browser, '#pos-level', 'Middle');
            $this->clickButtonByText($browser, 'Simpan Jabatan', '[role="dialog"]');

            $browser->waitForText('QA Automation Engineer', 15)
                ->assertSee('QA Automation Engineer');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
