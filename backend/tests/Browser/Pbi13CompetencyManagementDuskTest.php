<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi13CompetencyManagementDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi13CompetencyManagementDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_manager_views_competencies_and_creates_catalog_item_and_employee_views_own(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/competencies', 'Kompetensi');

            $browser->visit('/manager/competencies?tab=catalog')
                ->waitForText('Katalog Kompetensi', 15)
                ->assertSee('Tambah Kompetensi');

            $this->clickButtonByText($browser, 'Tambah Kompetensi');
            $browser->waitFor('#cat-name', 10);
            $this->setReactInputValue($browser, '#cat-name', 'Arsitektur Cloud Dusk PBI13');
            $this->setReactInputValue($browser, '#cat-category', 'Teknis');
            $this->clickButtonByText($browser, 'Tambah Kompetensi', '[role="dialog"]');

            $browser->waitForText('Arsitektur Cloud Dusk PBI13', 15);

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/competencies', 'Kompetensi');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_manager_empty_catalog_competency_shows_validation_alert(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $browser->visit('/manager/competencies?tab=catalog')
                ->waitForText('Katalog Kompetensi', 15);

            $this->clickButtonByText($browser, 'Tambah Kompetensi');
            $browser->waitFor('#competency-catalog-form', 10);
            $this->submitFormBypassingHtmlValidation($browser, '#competency-catalog-form');

            $browser->waitFor('[role="dialog"] [role="alert"]', 10)
                ->assertVisible('#competency-catalog-form');
        });
    }

    public function test_negative_employee_is_blocked_from_manager_and_admin_competencies(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');
            $browser->visit('/manager/competencies')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $browser->visit('/admin/competencies')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
