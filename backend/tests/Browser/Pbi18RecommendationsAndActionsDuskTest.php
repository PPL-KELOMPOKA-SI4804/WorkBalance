<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi18RecommendationsAndActionsDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi18RecommendationsAndActionsDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_manager_evaluates_recommendations_and_creates_improvement_action(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/recommendations', 'Evaluasi Rekomendasi');
            $this->clickButtonByText($browser, 'Evaluasi Rekomendasi');

            $browser->waitUntil(
                "document.body.textContent && !document.body.textContent.includes('Mengevaluasi...')",
                15
            );

            $this->visitWorkspaceRoute($browser, '/manager/improvement-actions', 'Tambah Rencana Manual');
            $this->clickButtonByText($browser, 'Tambah Rencana Manual');
            $browser->waitFor('#create-title', 10);
            $this->selectRadixOption($browser, '#create-dept', 'Rekayasa Perangkat Lunak');
            $this->selectRadixOption($browser, '#create-pic', 'Alya Permata');
            $this->setReactInputValue($browser, '#create-title', 'Redistribusi Sprint Dusk PBI18');
            $this->setReactInputValue($browser, '#create-plan', 'Realokasi 2 tugas prioritas menengah agar beban seimbang.');
            $this->clickButtonByText($browser, 'Simpan Rencana', '[role="dialog"]');

            $browser->waitForText('Redistribusi Sprint Dusk PBI18', 15);
            $this->assertPersistedAfterReload($browser, 'Redistribusi Sprint Dusk PBI18');

            $this->clickButtonByText($browser, 'Papan');
            $browser->waitForText('Redistribusi Sprint Dusk PBI18', 10);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_updates_action_progress_and_records_nfr08_audit_trail(): void
    {
        $this->browse(function (Browser $browser) {
            $title = 'Redistribusi Sprint Dusk PBI18';
            $auditNote = 'Koordinasi sprint selesai dilakukan PBI18.';

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/improvement-actions', $title);

            $browser->script("const row = Array.from(document.querySelectorAll('tbody tr')).find((r) => (r.textContent || '').includes('Redistribusi Sprint Dusk PBI18')); if (row) row.click();");
            $browser->waitFor('#upd-notes', 10);
            $this->setReactInputValue($browser, '#upd-notes', $auditNote);
            $this->clickButtonByText($browser, 'Simpan Pembaruan', '[role="dialog"]');

            $browser->waitForText($auditNote, 15)
                ->assertSee('JEJAK AUDIT PERUBAHAN (NFR-08)');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_searches_improvement_actions_and_sees_empty_state(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/improvement-actions', 'Redistribusi Sprint Dusk PBI18');

            $this->searchDataTable($browser, 'redistribusi sprint dusk pbi18', 'Cari judul, rencana');
            $browser->waitForText('Redistribusi Sprint Dusk PBI18', 10);

            $this->searchDataTable($browser, 'ZZZ_TIDAK_ADA_PBI18', 'Cari judul, rencana');
            $browser->waitUntilMissingText('Redistribusi Sprint Dusk PBI18', 10);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_manager_empty_improvement_action_shows_error_toast(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/improvement-actions', 'Tambah Rencana Manual');
            $this->clickButtonByText($browser, 'Tambah Rencana Manual');
            $browser->waitFor('#create-title', 10);
            $this->submitFormBypassingHtmlValidation($browser);

            $browser->waitForText('Lengkapi departemen', 10)
                ->assertVisible('#create-title');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_employee_is_blocked_from_recommendations_and_actions(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');
            $browser->visit('/manager/recommendations')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $browser->visit('/manager/improvement-actions')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
