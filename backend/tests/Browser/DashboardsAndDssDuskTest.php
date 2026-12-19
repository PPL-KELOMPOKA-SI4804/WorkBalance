<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

class DashboardsAndDssDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_pbi10_manager_and_employee_dashboards_render_key_metrics(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/dashboard', 'Prioritas Redistribusi')
                ->assertSee('Workload Risk Tim')
                ->assertSee('Decent Work Score')
                ->assertSee('Survei Agregat')
                ->assertSee('NFR-02');

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/dashboard', 'Catat Log')
                ->assertSee('Catat Log');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_pbi15_manager_views_analytics_trends_and_department_comparison(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/analytics-trends', 'Matriks Perbandingan Tren Departemen')
                ->waitForText('Operasional & Layanan', 15)
                ->assertSee('ENG')
                ->assertSee('OPS');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_pbi16_manager_views_work_condition_report_and_csv_export(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/reports', 'Unduh CSV')
                ->assertSee('Unduh CSV')
                ->assertSee('NFR-02');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_pbi18_manager_generates_recommendations_and_creates_improvement_action(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/recommendations', 'Evaluasi Rekomendasi');
            $this->clickButtonByText($browser, 'Evaluasi Rekomendasi');

            $browser->waitUntil(
                "document.body.textContent && !document.body.textContent.includes('Mengevaluasi...')",
                15
            );

            $this->visitWorkspaceRoute($browser, '/manager/improvement-actions', 'Tambah Rencana Manual');
            $this->clickButtonByText($browser, 'Tambah Rencana Manual');
            $browser->waitFor('#create-title', 10);
            $this->selectRadixOption($browser, '#create-dept', 'Rekayasa Perangkat Lunak');
            $this->selectRadixOption($browser, '#create-pic', 'Alya Permata');
            $this->setReactInputValue($browser, '#create-title', 'Redistribusi Sprint Dusk E2E');
            $this->setReactInputValue($browser, '#create-plan', 'Realokasi 2 tugas prioritas menengah agar beban seimbang.');
            $this->clickButtonByText($browser, 'Simpan Rencana', '[role="dialog"]');

            $browser->waitForText('Redistribusi Sprint Dusk E2E', 15);
            $this->clickButtonByText($browser, 'Papan');
            $browser->waitForText('Redistribusi Sprint Dusk E2E', 10);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
