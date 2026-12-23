<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi14SafetyIncidentDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi14SafetyIncidentDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_employee_reports_safety_incident_persists_and_manager_views_it(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');

            $this->visitWorkspaceRoute($browser, '/employee/safety-incidents', 'Laporkan Insiden K3');
            $this->clickButtonByText($browser, 'Laporkan Insiden K3');
            $browser->waitFor('#si-location', 10);
            $this->setReactInputValue($browser, '#si-location', 'Gudang Lantai 2 Dusk PBI14');
            $this->setReactInputValue($browser, '#si-description', 'Kabel listrik terbuka di dekat jalur evakuasi timur.');
            $this->clickButtonByText($browser, 'Kirim Laporan K3', '[role="dialog"]');

            $browser->waitForText('Gudang Lantai 2 Dusk PBI14', 15);
            $this->assertPersistedAfterReload($browser, 'Gudang Lantai 2 Dusk PBI14');

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/safety-incidents', 'Gudang Lantai 2 Dusk PBI14')
                ->assertSee('Gudang Lantai 2 Dusk PBI14');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_searches_safety_incidents_and_sees_empty_state(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/safety-incidents', 'Gudang Lantai 2 Dusk PBI14');

            $this->searchDataTable($browser, 'gudang lantai 2 dusk pbi14', 'Cari pelapor');
            $browser->waitForText('Gudang Lantai 2 Dusk PBI14', 10);

            $this->searchDataTable($browser, 'ZZZ_TIDAK_ADA_PBI14', 'Cari pelapor');
            $browser->waitUntilMissingText('Gudang Lantai 2 Dusk PBI14', 10);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_updates_k3_mitigation_status_and_persists(): void
    {
        $this->browse(function (Browser $browser) {
            $location = 'Gudang Lantai 2 Dusk PBI14';

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/safety-incidents', $location);

            $this->openRowActionsMenu($browser, 'Aksi insiden K3', $location);
            $this->clickMenuItemByText($browser, 'Tindak Lanjut K3');
            $browser->waitFor('#si-mitigation-status', 10);
            $this->selectRadixOption($browser, '#si-mitigation-status', 'Selesai Dimitigasi');
            $this->clickButtonByText($browser, 'Simpan Status K3', '[role="dialog"]');

            $browser->waitUntilMissing('#si-mitigation-status', 10);
            $this->assertPersistedAfterReload($browser, $location);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_employee_empty_safety_incident_shows_validation_alert(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');

            $this->visitWorkspaceRoute($browser, '/employee/safety-incidents', 'Laporkan Insiden K3');
            $this->clickButtonByText($browser, 'Laporkan Insiden K3');
            $browser->waitFor('#si-location', 10);
            $this->submitFormBypassingHtmlValidation($browser);

            $browser->waitFor('[role="dialog"] [role="alert"]', 10)
                ->assertVisible('#si-location');
        });
    }

    public function test_negative_employee_is_blocked_from_manager_safety_incidents(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');
            $browser->visit('/manager/safety-incidents')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
