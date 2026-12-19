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

    public function test_positive_employee_reports_workplace_issue_and_manager_views_it(): void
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

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/workplace-issues', $description)
                ->assertSee($description);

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
