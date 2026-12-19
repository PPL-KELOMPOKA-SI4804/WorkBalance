<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

class AuthAndRbacDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_login_page_shows_editorial_carousel_and_rejects_invalid_credentials(): void
    {
        $this->browse(function (Browser $browser) {
            $this->resetBrowserSession($browser);

            $browser
                ->assertSee('Masuk ke akun Anda')
                ->assertSee('AKUN UJI CEPAT')
                ->assertVisible('#email')
                ->assertVisible('#password')
                ->type('#email', 'admin@workbalance.id')
                ->type('#password', 'wrong-password-123')
                ->press('Masuk')
                ->waitFor('[role="alert"]', 10)
                ->assertPathIs('/login')
                ->assertVisible('[role="alert"]');
        });
    }

    public function test_admin_manager_and_employee_login_via_ui_redirect_to_role_dashboards(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginViaUi($browser, 'admin@workbalance.id', 'password123')
                ->waitForLocation('/admin/dashboard', 15)
                ->assertPathIs('/admin/dashboard')
                ->waitFor('main', 15);

            $this->loginViaUi($browser, 'manager@workbalance.id', 'password123')
                ->waitForLocation('/manager/dashboard', 15)
                ->assertPathIs('/manager/dashboard')
                ->waitFor('main', 15);

            $this->loginViaUi($browser, 'pegawai1@workbalance.id', 'password123')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard')
                ->waitFor('main', 15);

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_employee_is_blocked_from_admin_and_manager_routes_by_rbac_guard(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'employee');

            $browser
                ->visit('/admin/employees')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $browser
                ->visit('/manager/dashboard')
                ->waitForLocation('/employee/dashboard', 15)
                ->assertPathIs('/employee/dashboard');

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_app_shell_supports_sidebar_collapse_theme_toggle_and_logout(): void
    {
        $this->browse(function (Browser $browser) {
            $this->loginAsRole($browser, 'admin');

            $browser
                ->visit('/admin/dashboard')
                ->waitFor('main', 15)
                ->waitFor('button[aria-label="Ciutkan sidebar"]', 10);

            $browser->script("document.querySelector('button[aria-label=\"Ciutkan sidebar\"]').click();");
            $browser->waitFor('button[aria-label="Perluas sidebar"]', 10);

            $browser->script("document.querySelector('button[aria-label=\"Perluas sidebar\"]').click();");
            $browser->waitFor('button[aria-label="Ciutkan sidebar"]', 10);

            $initialDark = (bool) $browser->script("return document.documentElement.classList.contains('dark');")[0];
            $firstThemeLabel = $initialDark ? 'Beralih ke mode terang' : 'Beralih ke mode gelap';
            $secondThemeLabel = $initialDark ? 'Beralih ke mode gelap' : 'Beralih ke mode terang';
            $browser->script("document.querySelector('button[aria-label=\"{$firstThemeLabel}\"]').click();");
            $browser->waitUntil(
                "document.documentElement.classList.contains('dark') !== ".($initialDark ? 'true' : 'false'),
                5
            );
            $browser->script("document.querySelector('button[aria-label=\"{$secondThemeLabel}\"]').click();");
            $browser->waitUntil(
                "document.documentElement.classList.contains('dark') === ".($initialDark ? 'true' : 'false'),
                5
            );

            $this->openRadixTrigger($browser, 'button[aria-label^="Menu akun"]', '[role="menu"]')
                ->script(
                    "const item = Array.from(document.querySelectorAll('[role=\"menuitem\"]')).find((el) => el.textContent.includes('Keluar'));
                     if (!item) throw new Error('Logout menuitem not found');
                     item.click();"
                );

            $browser
                ->waitForLocation('/login', 15)
                ->assertPathIs('/login')
                ->waitForText('Masuk ke akun Anda', 10);

            $token = $browser->script("return window.localStorage.getItem('wb_token');")[0];
            $this->assertNull($token);
        });
    }
}
