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

    public function test_positive_quick_demo_buttons_autofill_and_password_visibility_toggle_works(): void
    {
        $this->browse(function (Browser $browser) {
            $this->resetBrowserSession($browser);

            $this->clickButtonByText($browser, 'Manajer');
            $browser->waitUntil("document.querySelector('#email').value === 'manager@workbalance.id'", 5)
                ->assertInputValue('#email', 'manager@workbalance.id')
                ->assertAttribute('#password', 'type', 'password');

            $browser->script("document.querySelector('button[aria-label=\"Tampilkan kata sandi\"]').click();");
            $browser->waitUntil("document.querySelector('#password').type === 'text'", 5)
                ->assertAttribute('#password', 'type', 'text');

            $browser->script("document.querySelector('button[aria-label=\"Sembunyikan kata sandi\"]').click();");
            $browser->waitUntil("document.querySelector('#password').type === 'password'", 5)
                ->assertAttribute('#password', 'type', 'password');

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

            $this->openRadixTrigger($browser, 'button[aria-label^="Menu akun"]', '[role="menu"]');
            $this->clickMenuItemByText($browser, 'Keluar');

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

    public function test_negative_empty_login_submission_keeps_user_on_login_page(): void
    {
        $this->browse(function (Browser $browser) {
            $this->resetBrowserSession($browser);
            $this->submitFormBypassingHtmlValidation($browser, 'form');

            $browser->pause(500)
                ->assertPathIs('/login')
                ->assertVisible('#email')
                ->assertVisible('#password');
        });
    }

    public function test_negative_corrupted_jwt_token_recovers_cleanly_to_login(): void
    {
        $this->browse(function (Browser $browser) {
            $browser->visit('/login');
            $browser->script(
                "window.localStorage.setItem('wb_token', 'invalid.jwt.token');
                 window.localStorage.setItem('wb_refresh_token', 'invalid.refresh.token');"
            );

            $browser->visit('/admin/dashboard')
                ->waitForLocation('/login', 15)
                ->assertPathIs('/login')
                ->waitForText('Masuk ke akun Anda', 10);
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
