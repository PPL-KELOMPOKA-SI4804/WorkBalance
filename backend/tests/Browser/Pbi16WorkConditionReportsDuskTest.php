<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi16WorkConditionReportsDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi16WorkConditionReportsDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_manager_and_admin_view_work_condition_reports_and_csv_export(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/reports', 'Unduh CSV')
                ->assertSee('Unduh CSV')
                ->assertSee('NFR-02');

            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/reports', 'Unduh CSV')
                ->assertSee('Unduh CSV');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_generates_report_edits_preview_dialog_and_saves_changes(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/reports', 'Susun Laporan');

            $this->clickButtonByText($browser, 'Susun Laporan');
            $browser->waitFor('#rpt-modal-title', 15);
            $this->setReactInputValue($browser, '#rpt-modal-title', 'Laporan Evaluasi Dusk PBI16');
            $this->setReactInputValue($browser, '#rpt-modal-notes', 'Catatan eksekutif hasil pengujian E2E PBI-16.');
            $this->clickButtonByText($browser, 'Simpan Perubahan', '[role="dialog"]');

            $browser->waitUntilMissing('#rpt-modal-title', 10)
                ->waitForText('Laporan Evaluasi Dusk PBI16', 10)
                ->assertSee('Catatan eksekutif hasil pengujian E2E PBI-16.');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_views_department_summary_table_in_report(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/reports', 'Evaluasi Kondisi Kerja per Departemen')
                ->assertSee('NFR-02');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_employee_and_guest_are_blocked_from_reports(): void
    {
        $this->browse(function (Browser $browser) {
            $this->resetBrowserSession($browser);
            $browser->visit('/manager/reports')
                ->waitForLocation('/login', 15)
                ->assertPathIs('/login');

            $this->loginAsRole($browser, 'employee');
            $browser->visit('/manager/reports')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $browser->visit('/admin/reports')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
