<?php

namespace Tests\Console;

use Laravel\Dusk\Console\DuskCommand as BaseDuskCommand;
use RuntimeException;
use Symfony\Component\Process\Process;

class DuskCommand extends BaseDuskCommand
{
    private const BACKEND_URL = 'http://127.0.0.1:8001';

    private const FRONTEND_URL = 'http://127.0.0.1:5174';

    private const DUSK_PORTS = [8001, 5174, 9515];

    private const DUSK_JWT_SECRET = 'dusk-e2e-local-secret-key-workbalance-2026';

    public function handle(): mixed
    {
        $frontendDir = realpath(base_path('../frontend'));

        if ($frontendDir === false || ! is_file($frontendDir.'/dist/index.html')) {
            $this->error('Build frontend belum ditemukan di frontend/dist/index.html. Jalankan `npm run build` di folder frontend/ terlebih dahulu.');

            return self::FAILURE;
        }

        $duskDb = base_path('database/dusk.sqlite');
        $baseEnv = $this->mergedDuskEnv($duskDb);
        $apiProcess = null;
        $webProcess = null;

        try {
            $this->stopStaleProcesses();
            $this->ensureDuskEnvFile();
            $this->prepareDuskDatabase($duskDb, $baseEnv);

            $apiProcess = $this->startApiServer($baseEnv);
            $webProcess = $this->startFrontendPreview($frontendDir, $baseEnv);

            $this->waitForHttpReady(self::BACKEND_URL.'/api/v1/auth/me', 30);
            $this->waitForHttpReady(self::FRONTEND_URL.'/login', 30);

            return parent::handle();
        } finally {
            $this->terminateProcessTree($apiProcess);
            $this->terminateProcessTree($webProcess);
            $this->stopStaleProcesses();
        }
    }

    /**
     * @return array<int, string>
     */
    protected function binary(): array
    {
        $binary = parent::binary();
        array_splice($binary, 0, 1, $this->phpBinaryWithSqlite());

        return $binary;
    }

    /**
     * @return array<string, mixed>
     */
    protected function env(): array
    {
        return array_merge(parent::env(), [
            'APP_ENV' => 'dusk',
            'APP_URL' => self::FRONTEND_URL,
            'DUSK_BASE_URL' => self::FRONTEND_URL,
            'DB_CONNECTION' => 'sqlite',
            'DB_DATABASE' => base_path('database/dusk.sqlite'),
            'JWT_SECRET' => self::DUSK_JWT_SECRET,
        ]);
    }

    /**
     * @return array<int, string>
     */
    private function phpBinaryWithSqlite(): array
    {
        $command = [PHP_BINARY];

        if (! extension_loaded('pdo_sqlite')) {
            $command[] = '-d';
            $command[] = 'extension=pdo_sqlite';
        }

        if (! extension_loaded('sqlite3')) {
            $command[] = '-d';
            $command[] = 'extension=sqlite3';
        }

        return $command;
    }

    /**
     * @return array<string, string>
     */
    private function mergedDuskEnv(string $duskDb): array
    {
        $inherited = getenv();
        $base = is_array($inherited) ? $inherited : [];

        return array_merge($base, [
            'APP_ENV' => 'dusk',
            'APP_URL' => self::FRONTEND_URL,
            'DUSK_BASE_URL' => self::FRONTEND_URL,
            'DB_CONNECTION' => 'sqlite',
            'DB_DATABASE' => $duskDb,
            'JWT_SECRET' => self::DUSK_JWT_SECRET,
        ]);
    }

    private function ensureDuskEnvFile(): void
    {
        $envDuskPath = base_path('.env.dusk.local');
        $envDuskExample = base_path('.env.dusk.example');

        if (is_file($envDuskPath) || ! is_file($envDuskExample)) {
            return;
        }

        $appKey = 'base64:'.base64_encode(random_bytes(32));
        $contents = (string) file_get_contents($envDuskExample);
        $updated = preg_replace('/^APP_KEY=.*$/m', 'APP_KEY='.$appKey, $contents);

        file_put_contents($envDuskPath, $updated ?? $contents);
    }

    /**
     * @param  array<string, string>  $env
     */
    private function prepareDuskDatabase(string $duskDb, array $env): void
    {
        if (is_file($duskDb)) {
            @unlink($duskDb);
        }

        touch($duskDb);

        $migrate = new Process(
            array_merge(
                $this->phpBinaryWithSqlite(),
                ['artisan', 'migrate:fresh', '--seed', '--force', '--env=dusk']
            ),
            base_path(),
            $env
        );
        $migrate->setTimeout(120);
        $migrate->run(function (string $type, string $buffer): void {
            $this->output->write($buffer);
        });

        if (! $migrate->isSuccessful()) {
            throw new RuntimeException('Failed to migrate and seed dusk.sqlite.');
        }
    }

    /**
     * @param  array<string, string>  $env
     */
    private function startApiServer(array $env): Process
    {
        $process = new Process(
            array_merge(
                $this->phpBinaryWithSqlite(),
                ['-S', '127.0.0.1:8001', '../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php']
            ),
            base_path('public'),
            $env
        );
        $process->setTimeout(null);
        $process->start();

        return $process;
    }

    /**
     * @param  array<string, string>  $env
     */
    private function startFrontendPreview(string $frontendDir, array $env): Process
    {
        $command = PHP_OS_FAMILY === 'Windows'
            ? ['cmd.exe', '/c', 'npx vite preview --host 127.0.0.1 --port 5174 --strictPort']
            : ['npx', 'vite', 'preview', '--host', '127.0.0.1', '--port', '5174', '--strictPort'];

        $process = new Process(
            $command,
            $frontendDir,
            array_merge($env, [
                'VITE_API_PROXY_TARGET' => self::BACKEND_URL,
            ])
        );
        $process->setTimeout(null);
        $process->start();

        return $process;
    }

    private function waitForHttpReady(string $url, int $timeoutSeconds): void
    {
        $deadline = microtime(true) + $timeoutSeconds;
        $context = stream_context_create([
            'http' => [
                'method' => 'GET',
                'timeout' => 3,
                'ignore_errors' => true,
            ],
        ]);

        while (microtime(true) < $deadline) {
            $response = @file_get_contents($url, false, $context);
            if ($response !== false) {
                return;
            }

            usleep(300_000);
        }

        throw new RuntimeException("Timed out waiting for HTTP endpoint: {$url}");
    }

    private function terminateProcessTree(?Process $process): void
    {
        if ($process === null || ! $process->isRunning()) {
            return;
        }

        $pid = $process->getPid();

        if (PHP_OS_FAMILY === 'Windows' && $pid !== null) {
            (new Process(['taskkill', '/PID', (string) $pid, '/T', '/F']))->run();

            return;
        }

        $process->stop(3);
    }

    private function stopStaleProcesses(): void
    {
        if (PHP_OS_FAMILY !== 'Windows') {
            return;
        }

        $ports = implode(',', self::DUSK_PORTS);
        $script = sprintf(
            'foreach ($p in @(%s)) { Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue | ForEach-Object { if ($_.OwningProcess -gt 0) { taskkill /PID $_.OwningProcess /T /F 2>$null | Out-Null } } }; Get-Process -Name chromedriver-win -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue',
            $ports
        );

        (new Process(['powershell', '-NoProfile', '-Command', $script]))->run();
    }
}
