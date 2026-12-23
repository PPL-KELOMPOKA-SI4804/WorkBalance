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

    public function test_positive_admin_creates_active_survey_and_persists_after_reload(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/surveys', 'Buat Survei');
            $this->clickButtonByText($browser, 'Buat Survei');
            $browser->waitFor('#survey-title', 10);
            $this->setReactInputValue($browser, '#survey-title', 'Survei Iklim Kerja Dusk PBI07');
            $this->setReactInputValue($browser, '#survey-description', 'Survei dibuat melalui UI oleh Admin.');
            $this->clickButtonByText($browser, 'Buat Survei', '[role="dialog"]');

            $browser->waitForText('Survei Iklim Kerja Dusk PBI07', 15);
            $this->assertPersistedAfterReload($browser, 'Survei Iklim Kerja Dusk PBI07');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_employee_submits_and_updates_survey_and_manager_views_aggregate(): void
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

            $this->openRowActionsMenu($browser, 'Aksi survei', $activeSurvey->title);
            $this->clickMenuItemByText($browser, 'Isi Survei');

            $browser->waitFor('#survey-response-comments', 10);
            $this->setReactInputValue($browser, '#survey-response-comments', 'Komentar positif awal PBI-07.');
            $this->clickButtonByText($browser, 'Kirim Jawaban', '[role="dialog"]');
            $browser->waitUntilMissing('#survey-response-comments', 10);

            $this->openRowActionsMenu($browser, 'Aksi survei', $activeSurvey->title);
            $this->clickMenuItemByText($browser, 'Perbarui Jawaban');
            $browser->waitFor('#survey-response-comments', 10);
            $this->setReactInputValue($browser, '#survey-response-comments', 'Komentar positif diperbarui PBI-07.');
            $this->clickButtonByText($browser, 'Perbarui Jawaban', '[role="dialog"]');
            $browser->waitUntilMissing('#survey-response-comments', 10);

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/surveys', $activeSurvey->title)
                ->assertSee($activeSurvey->title);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_searches_surveys_and_sees_empty_state(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/surveys', 'Survei Kesejahteraan Dusk PBI07');

            $this->searchDataTable($browser, 'kesejahteraan dusk pbi07', 'Cari judul atau periode');
            $browser->waitForText('Survei Kesejahteraan Dusk PBI07', 10);

            $this->searchDataTable($browser, 'ZZZ_TIDAK_ADA_PBI07', 'Cari judul atau periode');
            $browser->waitUntilMissingText('Survei Kesejahteraan Dusk PBI07', 10);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_nfr02_blocks_individual_survey_comment_from_manager_list_and_detail(): void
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

            $this->openRowActionsMenu($browser, 'Aksi survei', $activeSurvey->title);
            $this->clickMenuItemByText($browser, 'Isi Survei');

            $browser->waitFor('#survey-response-comments', 10);
            $this->setReactInputValue($browser, '#survey-response-comments', $privateComment);
            $this->clickButtonByText($browser, 'Kirim Jawaban', '[role="dialog"]');
            $browser->waitUntilMissing('#survey-response-comments', 10);

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/surveys', $activeSurvey->title)
                ->assertSee($activeSurvey->title)
                ->assertDontSee($privateComment);

            $browser->script("const row = Array.from(document.querySelectorAll('tbody tr')).find((r) => (r.textContent || '').includes('Survei Privasi Dusk PBI07')); if (row) row.click();");
            $browser->waitFor('[role="dialog"]', 10)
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
