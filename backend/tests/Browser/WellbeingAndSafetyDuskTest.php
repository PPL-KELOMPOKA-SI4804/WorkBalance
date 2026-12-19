<?php

namespace Tests\Browser;

use App\Models\WorkSurvey;
use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

class WellbeingAndSafetyDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_pbi07_employee_submits_survey_and_nfr02_blocks_private_comment_from_manager(): void
    {
        $this->browse(function (Browser $browser) {
            $activeSurvey = WorkSurvey::create([
                'title' => 'Survei Kesejahteraan Dusk E2E',
                'period_month' => now()->format('Y-m'),
                'description' => 'Survei kondisi kerja untuk pengujian privasi NFR-02.',
                'is_active' => true,
            ]);

            $privateComment = 'PRIVATE_DUSK_COMMENT_NFR02';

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
                ->assertDontSee($privateComment);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_pbi08_employee_reports_workplace_issue_and_manager_views_it(): void
    {
        $this->browse(function (Browser $browser) {
            $description = 'Pencahayaan ruang kerja timur redup Dusk E2E.';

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

    public function test_pbi14_employee_reports_safety_incident_and_manager_views_it(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');

            $this->visitWorkspaceRoute($browser, '/employee/safety-incidents', 'Laporkan Insiden K3');
            $this->clickButtonByText($browser, 'Laporkan Insiden K3');
            $browser->waitFor('#si-location', 10);
            $this->setReactInputValue($browser, '#si-location', 'Gudang Lantai 2 Dusk');
            $this->setReactInputValue($browser, '#si-description', 'Kabel listrik terbuka di dekat jalur evakuasi timur.');
            $this->clickButtonByText($browser, 'Kirim Laporan K3', '[role="dialog"]');

            $browser->waitForText('Gudang Lantai 2 Dusk', 15);

            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/safety-incidents', 'Gudang Lantai 2 Dusk')
                ->assertSee('Gudang Lantai 2 Dusk');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
