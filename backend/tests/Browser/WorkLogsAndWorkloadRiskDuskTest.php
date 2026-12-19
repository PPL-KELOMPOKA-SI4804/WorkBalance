<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

class WorkLogsAndWorkloadRiskDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_pbi09_employee_records_work_log_and_manager_views_read_only(): void
    {
        $this->browse(function (Browser $browser) {
            $activity = 'Implementasi suite pengujian Dusk E2E';

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/work-logs', 'Catat');
            $this->clickButtonByText($browser, 'Catat');

            $browser->waitFor('#wl-hours-spent', 10);
            $this->setReactInputValue($browser, '#wl-hours-spent', '4.5');
            $this->setReactInputValue($browser, '#wl-activity-description', $activity);
            $this->clickButtonByText($browser, 'Simpan Work Log', '[role="dialog"]');

            $browser->waitForText($activity, 15);

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/work-logs', $activity)
                ->assertDontSee('Simpan Work Log');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_pbi11_manager_recalculates_workload_risk_and_employee_views_personal_summary(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/workload-risk', 'Hitung Ulang');
            $this->clickButtonByText($browser, 'Hitung Ulang');

            $browser->waitForText('Alya Permata', 15)
                ->assertDontSee('Kinerja Buruk')
                ->assertDontSee('Pegawai Bermasalah');

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/workload-risk', 'Alya Permata')
                ->assertDontSee('Hitung Ulang');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
