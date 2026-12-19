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

    public function test_positive_employee_reports_safety_incident_and_manager_views_it(): void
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

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/safety-incidents', 'Gudang Lantai 2 Dusk PBI14')
                ->assertSee('Gudang Lantai 2 Dusk PBI14');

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
