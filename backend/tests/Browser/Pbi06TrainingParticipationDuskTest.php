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

    public function test_negative_admin_duplicate_participation_shows_validation_alert(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');

            $this->visitWorkspaceRoute($browser, '/admin/training-participations', 'Daftarkan Peserta');
            $this->clickButtonByText($browser, 'Daftarkan Peserta');
            $browser->waitFor('#training-participation-form', 10);
            $this->clickButtonByText($browser, 'Daftarkan Peserta', '[role="dialog"]');

            // Wait for either the duplicate error alert (if default pair already exists)
            // or the dialog closing after inserting the default pair.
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
