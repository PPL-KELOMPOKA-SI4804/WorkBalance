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

    public function test_positive_employee_records_work_log_persists_and_manager_views_read_only(): void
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
            $this->assertPersistedAfterReload($browser, $activity);

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/work-logs', $activity)
                ->assertDontSee('Simpan Work Log');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_employee_searches_work_logs_and_sees_empty_state(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/work-logs', 'Implementasi suite pengujian Dusk PBI09');

            $this->searchDataTable($browser, 'pbi09', 'Cari aktivitas');
            $browser->waitForText('Implementasi suite pengujian Dusk PBI09', 10);

            $this->searchDataTable($browser, 'ZZZ_TIDAK_ADA_PBI09', 'Cari aktivitas');
            $browser->waitUntilMissingText('Implementasi suite pengujian Dusk PBI09', 10);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_employee_edits_own_work_log_and_persists_after_reload(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/work-logs', 'Implementasi suite pengujian Dusk PBI09');

            $this->openRowActionsMenu($browser, 'Menu aksi work log', 'Implementasi suite pengujian Dusk PBI09');
            $this->clickMenuItemByText($browser, 'Ubah');
            $browser->waitFor('#wl-activity-description', 10);
            $this->setReactInputValue($browser, '#wl-activity-description', 'Implementasi Dusk PBI09 Diperbarui');
            $this->clickButtonByText($browser, 'Simpan Perubahan', '[role="dialog"]');

            $browser->waitForText('Implementasi Dusk PBI09 Diperbarui', 15);
            $this->assertPersistedAfterReload($browser, 'Implementasi Dusk PBI09 Diperbarui');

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

    public function test_negative_employee_zero_hours_or_empty_activity_shows_validation_alert(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/work-logs', 'Catat');
            $this->clickButtonByText($browser, 'Catat');

            $browser->waitFor('#work-log-form', 10);
            $this->setReactInputValue($browser, '#wl-hours-spent', '0');
            $this->setReactInputValue($browser, '#wl-activity-description', '');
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
