<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

class TasksAndAssignmentsDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_pbi03_manager_creates_task_and_toggles_kanban_while_employee_is_read_only(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');

            $this->visitWorkspaceRoute($browser, '/manager/tasks', 'Tambah Tugas');
            $this->clickButtonByText($browser, 'Tambah Tugas');
            $browser->waitFor('#task-title', 10);
            $this->setReactInputValue($browser, '#task-title', 'Audit Infrastruktur Dusk E2E');
            $this->selectRadixOption($browser, '#task-department', 'Rekayasa Perangkat Lunak');
            $this->setReactInputValue($browser, '#task-estimated-hours', '12');
            $this->clickButtonByText($browser, 'Simpan', '[role="dialog"]');

            $browser->waitForText('Audit Infrastruktur Dusk E2E', 15);

            $this->clickButtonByText($browser, 'Papan');
            $browser->waitForText('Papan Kanban Tugas', 10)
                ->assertSee('Audit Infrastruktur Dusk E2E');

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/tasks', 'Audit Infrastruktur Dusk E2E')
                ->assertDontSee('Tambah Tugas');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_pbi04_manager_views_assignments_and_kanban_while_employee_sees_scoped_view(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');

            $this->visitWorkspaceRoute($browser, '/manager/task-assignments', 'Penugasan');
            $this->clickButtonByText($browser, 'Papan');
            $browser->waitForText('Papan Kanban Penugasan', 10);

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/task-assignments', 'Penugasan')
                ->assertDontSee('Tambah Penugasan');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
