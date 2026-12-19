<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi05TrainingCatalogDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi05TrainingCatalogDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_admin_creates_training_program(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');

            $this->visitWorkspaceRoute($browser, '/admin/trainings', 'Tambah Pelatihan');
            $this->clickButtonByText($browser, 'Tambah Pelatihan');
            $browser->waitFor('#training-title', 10);
            $this->setReactInputValue($browser, '#training-title', 'Workshop Ergonomi Dusk PBI05');
            $this->setReactInputValue($browser, '#training-category', 'Keselamatan Kerja');
            $this->setReactInputValue($browser, '#training-duration', '8');
            $this->setReactInputValue($browser, '#training-provider', 'WorkBalance Academy');
            $this->clickButtonByText($browser, 'Simpan Pelatihan', '[role="dialog"]');

            $browser->waitForText('Workshop Ergonomi Dusk PBI05', 15)
                ->assertSee('WorkBalance Academy');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_admin_empty_training_submission_shows_validation_alert(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');

            $this->visitWorkspaceRoute($browser, '/admin/trainings', 'Tambah Pelatihan');
            $this->clickButtonByText($browser, 'Tambah Pelatihan');
            $browser->waitFor('#training-form', 10);
            $this->setReactInputValue($browser, '#training-duration', '0');
            $this->submitFormBypassingHtmlValidation($browser, '#training-form');

            $browser->waitFor('[role="dialog"] [role="alert"]', 10)
                ->assertVisible('#training-form');
        });
    }

    public function test_negative_employee_is_blocked_from_training_catalog_routes(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');

            $browser->visit('/admin/trainings')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $browser->visit('/manager/trainings')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
