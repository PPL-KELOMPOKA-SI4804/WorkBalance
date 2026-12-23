<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi03TaskManagementDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi03TaskManagementDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_manager_creates_task_persists_after_reload_and_toggles_kanban(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');

            $this->visitWorkspaceRoute($browser, '/manager/tasks', 'Tambah Tugas');
            $this->clickButtonByText($browser, 'Tambah Tugas');
            $browser->waitFor('#task-title', 10);
            $this->setReactInputValue($browser, '#task-title', 'Audit Infrastruktur Dusk PBI03');
            $this->selectRadixOption($browser, '#task-department', 'Rekayasa Perangkat Lunak');
            $this->setReactInputValue($browser, '#task-estimated-hours', '12');
            $this->clickButtonByText($browser, 'Simpan', '[role="dialog"]');

            $browser->waitForText('Audit Infrastruktur Dusk PBI03', 15);
            $this->assertPersistedAfterReload($browser, 'Audit Infrastruktur Dusk PBI03');

            $this->clickButtonByText($browser, 'Papan');
            $browser->waitForText('Papan Kanban Tugas', 10)
                ->assertSee('Audit Infrastruktur Dusk PBI03');

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/tasks', 'Audit Infrastruktur Dusk PBI03')
                ->assertSee('Audit Infrastruktur Dusk PBI03');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_searches_tasks_and_sees_empty_state(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/tasks', 'Audit Infrastruktur Dusk PBI03');

            $this->searchDataTable($browser, 'audit infrastruktur dusk pbi03', 'Cari judul tugas');
            $browser->waitForText('Audit Infrastruktur Dusk PBI03', 10);

            $this->searchDataTable($browser, 'ZZZ_TIDAK_ADA_PBI03', 'Cari judul tugas');
            $browser->waitUntilMissingText('Audit Infrastruktur Dusk PBI03', 10);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_edits_task_hours_and_persists_after_reload(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/tasks', 'Audit Infrastruktur Dusk PBI03');

            $this->openRowActionsMenu($browser, 'Menu aksi tugas', 'Audit Infrastruktur Dusk PBI03');
            $this->clickMenuItemByText($browser, 'Ubah');
            $browser->waitFor('#task-title', 10);
            $this->setReactInputValue($browser, '#task-title', 'Audit Infrastruktur Dusk PBI03 v2');
            $this->setReactInputValue($browser, '#task-estimated-hours', '16');
            $this->clickButtonByText($browser, 'Simpan Perubahan', '[role="dialog"]');

            $browser->waitForText('Audit Infrastruktur Dusk PBI03 v2', 15);
            $this->assertPersistedAfterReload($browser, 'Audit Infrastruktur Dusk PBI03 v2');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_manager_invalid_task_input_shows_validation_alert(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');

            $this->visitWorkspaceRoute($browser, '/manager/tasks', 'Tambah Tugas');
            $this->clickButtonByText($browser, 'Tambah Tugas');
            $browser->waitFor('#task-form', 10);
            $this->setReactInputValue($browser, '#task-estimated-hours', '0');
            $this->submitFormBypassingHtmlValidation($browser, '#task-form');

            $browser->waitFor('[role="dialog"] [role="alert"]', 10)
                ->assertVisible('#task-form');
        });
    }

    public function test_negative_manager_excessive_estimated_hours_is_rejected(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');

            $this->visitWorkspaceRoute($browser, '/manager/tasks', 'Tambah Tugas');
            $this->clickButtonByText($browser, 'Tambah Tugas');
            $browser->waitFor('#task-form', 10);
            $this->setReactInputValue($browser, '#task-title', 'Tugas Estimasi Tidak Masuk Akal');
            $this->selectRadixOption($browser, '#task-department', 'Rekayasa Perangkat Lunak');
            $this->setReactInputValue($browser, '#task-estimated-hours', '600');
            $this->submitFormBypassingHtmlValidation($browser, '#task-form');

            $browser->waitFor('[role="dialog"] [role="alert"]', 10)
                ->assertVisible('#task-form');
        });
    }

    public function test_negative_employee_cannot_create_task_or_access_manager_tasks(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');

            $this->visitWorkspaceRoute($browser, '/employee/tasks', 'Tugas')
                ->assertDontSee('Tambah Tugas');

            $browser->visit('/manager/tasks')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
