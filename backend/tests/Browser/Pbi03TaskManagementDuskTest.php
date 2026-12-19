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

    public function test_positive_manager_creates_task_and_toggles_kanban(): void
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

            $this->clickButtonByText($browser, 'Papan');
            $browser->waitForText('Papan Kanban Tugas', 10)
                ->assertSee('Audit Infrastruktur Dusk PBI03');

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/tasks', 'Audit Infrastruktur Dusk PBI03')
                ->assertSee('Audit Infrastruktur Dusk PBI03');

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
