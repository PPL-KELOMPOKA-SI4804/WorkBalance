<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/Pbi10ManagerDashboardDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class Pbi10ManagerDashboardDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_manager_dashboard_renders_kpi_cards_and_redistribution_table(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/dashboard', 'Prioritas Redistribusi')
                ->assertSee('Workload Risk Tim')
                ->assertSee('Decent Work Score')
                ->assertSee('Survei Agregat')
                ->assertSee('NFR-02');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_interacts_with_dashboard_trends_panel(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/dashboard', 'Tren Multi-Periode');

            $browser->script(
                "const btn = Array.from(document.querySelectorAll('button[role=\"tab\"]')).find((el) => (el.textContent || '').trim() === 'Mingguan');
                 if (!btn) throw new Error('Mingguan tab not found');
                 btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }));
                 btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
                 btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }));
                 btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
                 btn.click();"
            );
            $browser->waitForText('Tren Mingguan Workload Risk', 10);

            $browser->script(
                "const btn = Array.from(document.querySelectorAll('button[role=\"tab\"]')).find((el) => (el.textContent || '').trim() === 'Bulanan');
                 if (!btn) throw new Error('Bulanan tab not found');
                 btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }));
                 btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
                 btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }));
                 btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
                 btn.click();"
            );
            $browser->waitForText('Tren Multi-Periode Decent Work & Workload Risk', 10)
                ->assertSee('Eksplorasi Lengkap');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_employee_dashboard_renders_personal_metrics_and_quick_work_log(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/dashboard', 'Catat Log');

            $this->clickButtonByText($browser, 'Catat Log');
            $browser->waitFor('[role="dialog"]', 10)
                ->assertVisible('[role="dialog"]');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_dashboard_uses_non_punitive_terminology(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/dashboard', 'Prioritas Redistribusi')
                ->assertDontSee('Kinerja Buruk')
                ->assertDontSee('Pegawai Bermasalah');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_employee_and_guest_are_blocked_from_manager_dashboard(): void
    {
        $this->browse(function (Browser $browser) {
            $this->resetBrowserSession($browser);
            $browser->visit('/manager/dashboard')
                ->waitForLocation('/login', 15)
                ->assertPathIs('/login');

            $this->loginAsRole($browser, 'employee');
            $browser->visit('/manager/dashboard')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $browser->visit('/admin/dashboard')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_manager_switches_donut_chart_and_opens_metric_provenance_sheets(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/dashboard', 'Prioritas Redistribusi');

            // Switch donut chart from Decent Work to Workload Risk
            $browser->script(
                "const btn = Array.from(document.querySelectorAll('button[role=\"tab\"]')).find((el) => (el.textContent || '').trim() === 'Workload Risk');
                 if (!btn) throw new Error('Workload Risk tab not found');
                 btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }));
                 btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
                 btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }));
                 btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
                 btn.click();"
            );
            $browser->waitFor('[data-slot="workload-risk-donut"]', 10)
                ->assertSee('1. Waktu Kerja Mingguan')
                ->assertSee('4. Tekanan Tenggat');

            // Click Workload Risk Tim KPI card to open MetricProvenanceSheet
            $browser->click('button[aria-label="Lihat asal metrik Workload Risk Tim"]')
                ->waitForText('Asal & Rumus Workload Risk Tim', 10)
                ->assertSee('RINCIAN 4 SUB-INDIKATOR RATA-RATA TIM')
                ->assertSee('Override PP No. 35/2021');
            $this->clickButtonByText($browser, 'Tutup');
            $browser->pause(250);

            // Switch back to Decent Work donut and click Decent Work Score KPI card
            $browser->script(
                "const btn = Array.from(document.querySelectorAll('button[role=\"tab\"]')).find((el) => (el.textContent || '').trim() === 'Decent Work');
                 if (!btn) throw new Error('Decent Work tab not found');
                 btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }));
                 btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
                 btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }));
                 btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
                 btn.click();"
            );
            $browser->waitFor('[data-slot="decent-work-donut"]', 10);

            $browser->click('button[aria-label="Lihat asal metrik Decent Work Score"]')
                ->waitForText('Asal & Rumus Decent Work Score', 10)
                ->assertSee('RINCIAN 6 DIMENSI DECENT WORK')
                ->assertSee('Privasi NFR-02');
            $this->clickButtonByText($browser, 'Tutup');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_positive_sidebar_preserves_scroll_position_when_clicking_lower_item(): void
    {
        $this->browse(function (Browser $browser) {
            $browser->resize(1280, 720);
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/dashboard', 'Prioritas Redistribusi');

            $scrolledTop = $browser->script(
                "const nav = document.querySelector('[data-slot=\"sidebar-nav-scroll\"]');
                 if (!nav) throw new Error('Sidebar scroll container not found');
                 nav.scrollTop = nav.scrollHeight;
                 nav.dispatchEvent(new Event('scroll'));
                 return nav.scrollTop;"
            )[0];

            $this->assertGreaterThan(0, (int) $scrolledTop, 'Sidebar should be scrollable at 720px height');

            $browser->script(
                "const link = document.querySelector('aside a[href=\"/manager/positions\"]')
                    || Array.from(document.querySelectorAll('aside a')).slice(-1)[0];
                 if (!link) throw new Error('Lower sidebar link not found');
                 link.click();"
            );
            $browser->pause(500);

            $afterTop = (int) $browser->script(
                "const nav = document.querySelector('[data-slot=\"sidebar-nav-scroll\"]');
                 return nav ? nav.scrollTop : -1;"
            )[0];

            $this->assertGreaterThan(0, $afterTop, 'Sidebar scroll position must stay preserved after clicking a lower link');
            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
