<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi04TaskAssignmentManagementDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi04TaskAssignmentManagementDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_manager_views_assignments_and_kanban_and_employee_views_scoped(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');

            $this->visitWorkspaceRoute($browser, '/manager/task-assignments', 'Penugasan');
            $this->clickButtonByText($browser, 'Papan');
            $browser->waitForText('Papan Kanban Penugasan', 10);

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/task-assignments', 'Penugasan');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_searches_assignments_and_sees_empty_state(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/task-assignments', 'Alya Permata');

            $this->searchDataTable($browser, 'alya', 'Cari judul tugas');
            $browser->waitForText('Alya Permata', 10);

            $this->searchDataTable($browser, 'ZZZ_TIDAK_ADA_PBI04', 'Cari judul tugas');
            $browser->waitUntilMissingText('Alya Permata', 10);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_opens_assignment_detail_sheet(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/task-assignments', 'Alya Permata');

            $browser->script("const row = Array.from(document.querySelectorAll('tbody tr')).find((r) => (r.textContent || '').includes('Alya Permata')); if (row) row.click();");
            $browser->waitFor('[role="dialog"]', 10)
                ->assertSee('Alya Permata');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_manager_duplicate_assignment_shows_validation_alert(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');

            $this->visitWorkspaceRoute($browser, '/manager/task-assignments', 'Tetapkan Tugas');
            $this->clickButtonByText($browser, 'Tetapkan Tugas');
            $browser->waitFor('#assignment-form', 10);
            $this->clickButtonByText($browser, 'Simpan Penugasan', '[role="dialog"]');

            // Wait for either duplicate rejection alert (if default pair already exists)
            // or dialog closing after assigning the default pair.
            $browser->waitUntil(
                "document.querySelector('[role=\"dialog\"] [role=\"alert\"]') !== null || document.querySelector('#assignment-form') === null",
                10
            );

            $hasAlert = (bool) $browser->script("return document.querySelector('[role=\"dialog\"] [role=\"alert\"]') !== null;")[0];

            if (! $hasAlert) {
                $this->clickButtonByText($browser, 'Tetapkan Tugas');
                $browser->waitFor('#assignment-form', 10);
                $this->clickButtonByText($browser, 'Simpan Penugasan', '[role="dialog"]');
                $browser->waitFor('[role="dialog"] [role="alert"]', 10);
            }

            $browser->assertVisible('#assignment-form');
        });
    }

    public function test_negative_employee_cannot_create_assignment_or_access_manager_route(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');

            $this->visitWorkspaceRoute($browser, '/employee/task-assignments', 'Penugasan')
                ->assertDontSee('Tetapkan Tugas');

            $browser->visit('/manager/task-assignments')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
