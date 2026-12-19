<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi09WorkLogDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi09WorkLogDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_employee_records_work_log_and_manager_views_read_only(): void
    {
        $this->browse(function (Browser $browser) {
            $activity = 'Implementasi suite pengujian Dusk PBI09';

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

    public function test_negative_employee_exceeding_24_hours_shows_validation_alert(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/work-logs', 'Catat');
            $this->clickButtonByText($browser, 'Catat');

            $browser->waitFor('#work-log-form', 10);
            $this->setReactInputValue($browser, '#wl-hours-spent', '30');
            $this->setReactInputValue($browser, '#wl-activity-description', 'Durasi tidak valid melebihi batas harian');
            $this->submitFormBypassingHtmlValidation($browser, '#work-log-form');

            $browser->waitFor('[role="dialog"] [role="alert"]', 10)
                ->assertVisible('#work-log-form');
        });
    }

    public function test_negative_manager_cannot_log_hours_and_employee_blocked_from_manager_work_logs(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/work-logs', 'Log Kerja')
                ->assertDontSee('Catat Work Log');

            $this->loginAsRole($browser, 'employee');
            $browser->visit('/manager/work-logs')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
