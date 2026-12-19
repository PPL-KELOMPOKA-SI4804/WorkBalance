<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\Browser\Concerns\InteractsWithWorkBalance;
use Tests\DuskTestCase;

/**
 * Jalankan file test ini saja (dari folder backend/):
 * php artisan dusk tests/Browser/AuthAndRbacDuskTest.php
 *
 * Jalankan seluruh suite Laravel Dusk (dari folder backend/):
 * php artisan dusk
 */
class AuthAndRbacDuskTest extends DuskTestCase
{
    use InteractsWithWorkBalance;

    public function test_positive_admin_manager_and_employee_login_via_ui_redirect_to_role_dashboards(): void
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

    public function test_positive_app_shell_supports_sidebar_collapse_theme_toggle_and_logout(): void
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

            $this->assertNoSevereConsoleErrors($browser);
        });
    }

    public function test_negative_login_rejects_invalid_credentials_and_shows_alert(): void
    {
        $this->browse(function (Browser $browser) {
            $this->resetBrowserSession($browser);

            $browser
                ->assertSee('Masuk ke akun Anda')
                ->assertSee('AKUN UJI CEPAT')
                ->assertVisible('#email')
                ->assertVisible('#password');

            $this->setReactInputValue($browser, '#email', 'admin@workbalance.id');
            $this->setReactInputValue($browser, '#password', 'wrong-password-123');
            $browser->script("document.querySelector('form button[type=\"submit\"]').click();");

            $browser
                ->waitFor('[role="alert"]', 10)
                ->assertPathIs('/login')
                ->assertVisible('[role="alert"]');
        });
    }

    public function test_negative_employee_and_guest_are_blocked_from_restricted_routes(): void
    {
        $this->browse(function (Browser $browser) {
            $this->resetBrowserSession($browser);

            $browser
                ->visit('/admin/dashboard')
                ->waitForLocation('/login', 15)
                ->assertPathIs('/login');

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
}
