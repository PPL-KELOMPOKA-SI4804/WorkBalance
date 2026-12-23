<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi06TrainingParticipationDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi06TrainingParticipationDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_admin_and_employee_view_training_participations(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/training-participations', 'Daftarkan Peserta')
                ->assertSee('Daftarkan Peserta');

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/training-participations', 'Partisipasi');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_admin_searches_participations_and_sees_empty_state(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/training-participations', 'Daftarkan Peserta');

            $this->searchDataTable($browser, 'ZZZ_TIDAK_ADA_PBI06', 'Cari nama, kode');
            $browser->pause(500)
                ->assertSee('Tidak ada');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_admin_enrolls_or_opens_participation_detail_cleanly(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/training-participations', 'Daftarkan Peserta');
            $this->clickButtonByText($browser, 'Daftarkan Peserta');
            $browser->waitFor('#training-participation-form', 10);
            $this->clickButtonByText($browser, 'Daftarkan Peserta', '[role="dialog"]');

            $browser->waitUntil(
                "document.querySelector('[role=\"dialog\"] [role=\"alert\"]') !== null || document.querySelector('#training-participation-form') === null",
                10
            );

            $browser->visit('/admin/training-participations')
                ->waitForText('Daftarkan Peserta', 15);
            $browser->waitUntil("document.querySelector('tbody tr') !== null", 10);
            $browser->script("document.querySelector('tbody tr').click();");
            $browser->waitFor('[role="dialog"]', 10)
                ->assertVisible('[role="dialog"]');
        });
    }

    public function test_negative_admin_duplicate_participation_shows_validation_alert(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');

            $this->visitWorkspaceRoute($browser, '/admin/training-participations', 'Daftarkan Peserta');
            $this->clickButtonByText($browser, 'Daftarkan Peserta');
            $browser->waitFor('#training-participation-form', 10);
            $this->clickButtonByText($browser, 'Daftarkan Peserta', '[role="dialog"]');

            $browser->waitUntil(
                "document.querySelector('[role=\"dialog\"] [role=\"alert\"]') !== null || document.querySelector('#training-participation-form') === null",
                10
            );

            $hasAlert = (bool) $browser->script("return document.querySelector('[role=\"dialog\"] [role=\"alert\"]') !== null;")[0];

            if (! $hasAlert) {
                $this->clickButtonByText($browser, 'Daftarkan Peserta');
                $browser->waitFor('#training-participation-form', 10);
                $this->clickButtonByText($browser, 'Daftarkan Peserta', '[role="dialog"]');
                $browser->waitFor('[role="dialog"] [role="alert"]', 10);
            }

            $browser->assertVisible('#training-participation-form');
        });
    }

    public function test_negative_employee_cannot_enroll_or_access_admin_participations(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');

            $this->visitWorkspaceRoute($browser, '/employee/training-participations', 'Partisipasi')
                ->assertDontSee('Daftarkan Peserta');

            $browser->visit('/admin/training-participations')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
