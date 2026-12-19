<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

class TrainingsAndCompetenciesDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_pbi05_admin_creates_training_program_in_catalog(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');

            $this->visitWorkspaceRoute($browser, '/admin/trainings', 'Tambah Pelatihan');
            $this->clickButtonByText($browser, 'Tambah Pelatihan');
            $browser->waitFor('#training-title', 10);
            $this->setReactInputValue($browser, '#training-title', 'Workshop Ergonomi Dusk E2E');
            $this->setReactInputValue($browser, '#training-category', 'Keselamatan Kerja');
            $this->setReactInputValue($browser, '#training-duration', '8');
            $this->setReactInputValue($browser, '#training-provider', 'WorkBalance Academy');
            $this->clickButtonByText($browser, 'Simpan Pelatihan', '[role="dialog"]');

            $browser->waitForText('Workshop Ergonomi Dusk E2E', 15)
                ->assertSee('WorkBalance Academy');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_pbi06_admin_views_participations_and_employee_sees_scoped_read_only_view(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');
            $this->visitWorkspaceRoute($browser, '/admin/training-participations', 'Daftarkan Peserta')
                ->assertSee('Daftarkan Peserta');

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/training-participations', 'Partisipasi')
                ->assertDontSee('Daftarkan Peserta');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_pbi13_manager_views_competency_gaps_and_catalog_tab(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'manager');
            $this->visitWorkspaceRoute($browser, '/manager/competencies', 'Kompetensi');

            $browser->visit('/manager/competencies?tab=catalog')
                ->waitForText('Katalog Kompetensi', 15)
                ->assertSee('Tambah Kompetensi');

            $this->loginAsRole($browser, 'employee');
            $this->visitWorkspaceRoute($browser, '/employee/competencies', 'Kompetensi');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }
}
