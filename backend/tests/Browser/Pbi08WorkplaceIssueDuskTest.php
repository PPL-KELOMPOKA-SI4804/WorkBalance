<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi08WorkplaceIssueDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi08WorkplaceIssueDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_employee_reports_workplace_issue_persists_and_manager_views_it(): void
    {
        $this->browse(function (Browser $browser) {
            $description = 'Pencahayaan ruang kerja timur redup PBI08.';

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/workplace-issues', 'Laporkan Masalah');
            $this->clickButtonByText($browser, 'Laporkan Masalah');
            $browser->waitFor('#wi-description', 10);
            $this->setReactInputValue($browser, '#wi-description', $description);
            $this->clickButtonByText($browser, 'Kirim Laporan', '[role="dialog"]');

            $browser->waitForText($description, 15);
            $this->assertPersistedAfterReload($browser, $description);

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/workplace-issues', $description)
                ->assertSee($description);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_searches_workplace_issues_and_sees_empty_state(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/workplace-issues', 'Pencahayaan ruang kerja timur redup PBI08.');

            $this->searchDataTable($browser, 'pencahayaan ruang kerja', 'Cari kategori');
            $browser->waitForText('Pencahayaan ruang kerja timur redup PBI08.', 10);

            $this->searchDataTable($browser, 'ZZZ_TIDAK_ADA_PBI08', 'Cari kategori');
            $browser->waitUntilMissingText('Pencahayaan ruang kerja timur redup PBI08.', 10);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_follows_up_issue_and_persists_resolution_notes(): void
    {
        $this->browse(function (Browser $browser) {
            $description = 'Pencahayaan ruang kerja timur redup PBI08.';
            $notes = 'Lampu LED baru telah dipasang tim fasilitas PBI08.';

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/workplace-issues', $description);

            $this->openRowActionsMenu($browser, 'Aksi laporan masalah', $description);
            $this->clickMenuItemByText($browser, 'Tindak Lanjut');
            $browser->waitFor('#wi-followup-notes', 10);
            $this->selectRadixOption($browser, '#wi-followup-status', 'Selesai');
            $this->setReactInputValue($browser, '#wi-followup-notes', $notes);
            $this->clickButtonByText($browser, 'Simpan Tindak Lanjut', '[role="dialog"]');

            $browser->waitUntilMissing('#wi-followup-notes', 10);
            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/workplace-issues', $description);
            $browser->script("const row = Array.from(document.querySelectorAll('tbody tr')).find((r) => (r.textContent || '').includes('PBI08')); if (row) row.click();");
            $browser->waitForText($notes, 10);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_employee_empty_issue_description_shows_validation_alert(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/workplace-issues', 'Laporkan Masalah');
            $this->clickButtonByText($browser, 'Laporkan Masalah');
            $browser->waitFor('#wi-description', 10);
            $this->submitFormBypassingHtmlValidation($browser);

            $browser->waitFor('[role="dialog"] [role="alert"]', 10)
                ->assertVisible('#wi-description');
        });
    }

    public function test_negative_employee_is_blocked_from_manager_workplace_issues(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');
            $browser->visit('/manager/workplace-issues')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
