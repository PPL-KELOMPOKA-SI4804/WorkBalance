<?php

namespace Tests\Browser\Concerns;

use App\Models\UserAccount;
use App\Services\JwtService;
use Illuminate\Support\Facades\Artisan;
use Laravel\Dusk\Browser;
use RuntimeException;

trait InteractsWithWorkBalance
{
    protected const ROLE_EMAILS = [
        'admin' => 'admin@workbalance.id',
        'manager' => 'manager@workbalance.id',
        'employee' => 'pegawai1@workbalance.id',
        'employee2' => 'pegawai2@workbalance.id',
    ];

    /**
     * Safely reset and re-seed ONLY the isolated SQLite Dusk database.
     */
    protected function resetDuskDatabase(): void
    {
        $connection = (string) config('database.default');
        $dbPath = str_replace('\\', '/', (string) config('database.connections.sqlite.database'));

        if ($connection !== 'sqlite' || ! str_ends_with($dbPath, 'dusk.sqlite')) {
            throw new RuntimeException(
                "Refusing to reset non-Dusk database (connection={$connection}, path={$dbPath})."
            );
        }

        Artisan::call('migrate:fresh', [
            '--seed' => true,
            '--force' => true,
        ]);
    }

    /**
     * Clear JWT tokens and storage so KeepAlive caches never bleed between tests.
     */
    protected function resetBrowserSession(Browser $browser): Browser
    {
        $browser->visit('/login');
        $browser->script('window.localStorage.clear(); window.sessionStorage.clear();');

        return $browser
            ->visit('/login')
            ->waitForText('Masuk ke akun Anda', 15);
    }

    /**
     * Perform a full interactive UI login via /login form.
     */
    protected function loginViaUi(Browser $browser, string $email, string $password = 'password123'): Browser
    {
        $browser->visit('/login');
        $browser->script('window.localStorage.clear(); window.sessionStorage.clear();');
        $browser
            ->visit('/login')
            ->waitFor('#email', 15)
            ->waitFor('#password', 15);

        $this->setReactInputValue($browser, '#email', $email);
        $this->setReactInputValue($browser, '#password', $password);

        return $browser->script("document.querySelector('form button[type=\"submit\"]').click();") ? $browser : $browser;
    }

    /**
     * Deterministically update a React 19 controlled <input> or <textarea> value.
     */
    protected function setReactInputValue(Browser $browser, string $selector, string $value): Browser
    {
        $browser->waitFor($selector, 10);
        $escapedSelector = json_encode($selector, JSON_THROW_ON_ERROR);
        $escapedValue = json_encode($value, JSON_THROW_ON_ERROR);

        $browser->script(
            "const el = document.querySelector({$escapedSelector});
             if (!el) throw new Error('Input not found: ' + {$escapedSelector});
             const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
             const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
             setter.call(el, {$escapedValue});
             el.dispatchEvent(new Event('input', { bubbles: true }));
             el.dispatchEvent(new Event('change', { bubbles: true }));"
        );

        return $browser;
    }

    /**
     * Deterministically open a Radix UI DropdownMenu or Select trigger on headless Chrome.
     */
    protected function openRadixTrigger(Browser $browser, string $selector, string $waitSelector = '[role="menu"]'): Browser
    {
        $browser->waitFor($selector, 10);
        $escaped = json_encode($selector, JSON_THROW_ON_ERROR);
        $browser->script(
            "const el = document.querySelector({$escaped});
             if (!el) throw new Error('Radix trigger not found: ' + {$escaped});
             el.scrollIntoView({ block: 'center' });
             el.focus();
             el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }));
             el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
             el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }));
             el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
             el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));"
        );

        return $browser->waitFor($waitSelector, 8);
    }

    /**
     * Inject a valid signed JWT pair directly into localStorage for fast, deterministic feature tests.
     */
    protected function loginAsRole(Browser $browser, string $role): UserAccount
    {
        $email = self::ROLE_EMAILS[$role] ?? $role;
        $user = UserAccount::query()
            ->where('email', $email)
            ->firstOrFail();

        $tokens = app(JwtService::class)->issueTokenPair($user);
        $access = json_encode($tokens['access_token'], JSON_THROW_ON_ERROR);
        $refresh = json_encode($tokens['refresh_token'], JSON_THROW_ON_ERROR);

        $browser->visit('/login');
        $browser->script(
            "window.localStorage.clear(); window.sessionStorage.clear();
             window.localStorage.setItem('wb_token', {$access});
             window.localStorage.setItem('wb_refresh_token', {$refresh});"
        );

        return $user;
    }

    /**
     * Navigate to a workspace route and wait for its main heading/text to appear.
     */
    protected function visitWorkspaceRoute(Browser $browser, string $path, string $expectedText, int $seconds = 15): Browser
    {
        return $browser
            ->visit($path)
            ->waitForText($expectedText, $seconds);
    }

    /**
     * Open a Radix UI Select by its trigger selector and choose an option containing label text.
     */
    protected function selectRadixOption(Browser $browser, string $triggerSelector, string $optionText): Browser
    {
        $this->openRadixTrigger($browser, $triggerSelector, '[role="listbox"]');
        $escaped = json_encode($optionText, JSON_THROW_ON_ERROR);
        $browser->script(
            "const options = Array.from(document.querySelectorAll('[role=\"option\"]'));
             const match = options.find((el) => el.textContent && el.textContent.includes({$escaped}));
             if (!match) throw new Error('Radix option not found: ' + {$escaped});
             match.click();"
        );

        return $browser;
    }

    /**
     * Click a visible button matching exact or partial label inside an optional CSS scope.
     */
    protected function clickButtonByText(Browser $browser, string $label, string $scopeSelector = 'body'): Browser
    {
        $escapedLabel = json_encode($label, JSON_THROW_ON_ERROR);
        $escapedScope = json_encode($scopeSelector, JSON_THROW_ON_ERROR);

        $browser->waitUntil(
            "(() => {
                const scope = document.querySelector({$escapedScope}) || document;
                return Array.from(scope.querySelectorAll('button')).some(
                    (b) => !b.disabled && b.offsetParent !== null && (b.textContent || '').trim().includes({$escapedLabel})
                );
            })()",
            10
        );

        $browser->script(
            "const scope = document.querySelector({$escapedScope}) || document;
             const btn = Array.from(scope.querySelectorAll('button')).find(
                 (b) => !b.disabled && b.offsetParent !== null && (b.textContent || '').trim().includes({$escapedLabel})
             );
             if (!btn) throw new Error('Button not found: ' + {$escapedLabel});
             btn.click();"
        );

        return $browser;
    }

    /**
     * Bypass HTML5 native constraint tooltips so React/Laravel validation runs deterministically.
     */
    protected function submitFormBypassingHtmlValidation(Browser $browser, string $formSelector = '[role="dialog"] form'): Browser
    {
        $browser->waitFor($formSelector, 10);
        $escaped = json_encode($formSelector, JSON_THROW_ON_ERROR);
        $browser->script(
            "const form = document.querySelector({$escaped});
             if (!form) throw new Error('Form not found: ' + {$escaped});
             form.noValidate = true;
             form.requestSubmit();"
        );

        return $browser;
    }

    /**
     * Assert that browser console has no severe JavaScript runtime errors.
     */
    protected function assertNoSevereConsoleErrors(Browser $browser): void
    {
        $logs = $browser->driver->manage()->getLog('browser');
        $severe = array_values(array_filter($logs, function (array $entry): bool {
            if (($entry['level'] ?? '') !== 'SEVERE') {
                return false;
            }
            $message = (string) ($entry['message'] ?? '');

            return ! str_contains($message, 'favicon.ico');
        }));

        $this->assertSame([], $severe, 'Unexpected SEVERE browser console errors: '.json_encode($severe));
    }
}
