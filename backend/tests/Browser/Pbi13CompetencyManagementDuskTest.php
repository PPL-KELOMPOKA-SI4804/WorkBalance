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

    public function test_positive_manager_creates_catalog_competency_persists_and_employee_views_own(): void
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
            $this->assertPersistedAfterReload($browser, 'Arsitektur Cloud Dusk PBI13');

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/competencies', 'Kompetensi');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_searches_competency_catalog_and_sees_empty_state(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $browser->visit('/manager/competencies?tab=catalog')
                ->waitForText('Arsitektur Cloud Dusk PBI13', 15);

            $this->searchDataTable($browser, 'arsitektur cloud dusk pbi13', 'Cari nama, kategori');
            $browser->waitForText('Arsitektur Cloud Dusk PBI13', 10);

            $this->searchDataTable($browser, 'ZZZ_TIDAK_ADA_PBI13', 'Cari nama, kategori');
            $browser->waitUntilMissingText('Arsitektur Cloud Dusk PBI13', 10);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_opens_assessment_modal_and_validates_form(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/competencies', 'Kompetensi');

            $this->clickButtonByText($browser, 'Catat');
            $browser->waitFor('#employee-competency-form', 10)
                ->assertVisible('#ec-employee-id')
                ->assertVisible('#ec-competency-id');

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
