<?php

namespace Tests\Browser;

use App\Models\WorkSurvey;
use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi07WorkSurveyDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi07WorkSurveyDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_employee_submits_survey_and_manager_views_aggregate(): void
    {
        $this->browse(function (Browser $browser) {
            $activeSurvey = WorkSurvey::create([
                'title' => 'Survei Kesejahteraan Dusk PBI07',
                'period_month' => now()->format('Y-m'),
                'description' => 'Survei kondisi kerja untuk pengujian positif PBI-07.',
                'is_active' => true,
            ]);

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/surveys', $activeSurvey->title);

            $browser->waitUntil(
                "document.querySelector('tr button[aria-label=\"Aksi survei\"]') !== null",
                10
            );
            $this->openRadixTrigger($browser, 'button[aria-label="Aksi survei"]', '[role="menu"]')
                ->script(
                    "const item = Array.from(document.querySelectorAll('[role=\"menuitem\"]')).find(
                        (el) => el.textContent && (el.textContent.includes('Isi Survei') || el.textContent.includes('Perbarui Jawaban'))
                     );
                     if (!item) throw new Error('Survey response menuitem not found');
                     item.click();"
                );

            $browser->waitFor('#survey-response-comments', 10);
            $this->setReactInputValue($browser, '#survey-response-comments', 'Komentar positif pengujian PBI-07.');
            $this->clickButtonByText($browser, 'Kirim Jawaban', '[role="dialog"]');
            $browser->waitUntilMissing('#survey-response-comments', 10);

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/surveys', $activeSurvey->title)
                ->assertSee($activeSurvey->title);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_nfr02_blocks_individual_survey_comment_from_manager(): void
    {
        $this->browse(function (Browser $browser) {
            $activeSurvey = WorkSurvey::create([
                'title' => 'Survei Privasi Dusk PBI07',
                'period_month' => now()->format('Y-m'),
                'description' => 'Survei kondisi kerja untuk pengujian privasi NFR-02.',
                'is_active' => true,
            ]);

            $privateComment = 'PRIVATE_DUSK_COMMENT_NFR02_PBI07';

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/surveys', $activeSurvey->title);

            $browser->waitUntil(
                "document.querySelector('tr button[aria-label=\"Aksi survei\"]') !== null",
                10
            );
            $this->openRadixTrigger($browser, 'button[aria-label="Aksi survei"]', '[role="menu"]')
                ->script(
                    "const item = Array.from(document.querySelectorAll('[role=\"menuitem\"]')).find(
                        (el) => el.textContent && (el.textContent.includes('Isi Survei') || el.textContent.includes('Perbarui Jawaban'))
                     );
                     if (!item) throw new Error('Survey response menuitem not found');
                     item.click();"
                );

            $browser->waitFor('#survey-response-comments', 10);
            $this->setReactInputValue($browser, '#survey-response-comments', $privateComment);
            $this->clickButtonByText($browser, 'Kirim Jawaban', '[role="dialog"]');
            $browser->waitUntilMissing('#survey-response-comments', 10);

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/surveys', $activeSurvey->title)
                ->assertSee($activeSurvey->title)
                ->assertDontSee($privateComment);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_admin_empty_survey_shows_alert_and_employee_blocked_from_admin_surveys(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/surveys', 'Buat Survei');
            $this->clickButtonByText($browser, 'Buat Survei');
            $browser->waitFor('#survey-form', 10);
            $this->submitFormBypassingHtmlValidation($browser, '#survey-form');
            $browser->waitFor('[role="dialog"] [role="alert"]', 10)
                ->assertVisible('#survey-form');

            $this->loginAsRole($browser, 'employee');
            $browser->visit('/admin/surveys')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');
        });
    }
}
