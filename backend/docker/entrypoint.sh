#!/usr/bin/env sh
set -eu

mkdir -p \
    /app/storage/app/public \
    /app/storage/framework/cache/data \
    /app/storage/framework/sessions \
    /app/storage/framework/testing \
    /app/storage/framework/views \
    /app/storage/logs \
    /app/bootstrap/cache

# Ensure private PostgreSQL schema exists when configured (e.g., Supabase DB_SCHEMA=workbalance)
if [ "${DB_CONNECTION:-}" = "pgsql" ] && [ -n "${DB_SCHEMA:-}" ] && [ "${DB_SCHEMA}" != "public" ]; then
    php -r '
        $schema = getenv("DB_SCHEMA");
        if (!preg_match("/^[a-zA-Z_][a-zA-Z0-9_]*$/", $schema)) {
            fwrite(STDERR, "Invalid DB_SCHEMA identifier.\n");
            exit(1);
        }
        $dbUrl = getenv("DB_URL") ?: getenv("DATABASE_URL");
        if ($dbUrl) {
            $parts = parse_url($dbUrl);
            $host = $parts["host"] ?? "127.0.0.1";
            $port = $parts["port"] ?? 5432;
            $db = ltrim($parts["path"] ?? "/postgres", "/");
            $user = isset($parts["user"]) ? urldecode($parts["user"]) : "postgres";
            $pass = isset($parts["pass"]) ? urldecode($parts["pass"]) : "";
            parse_str($parts["query"] ?? "", $query);
            $sslmode = $query["sslmode"] ?? (getenv("DB_SSLMODE") ?: "require");
        } else {
            $host = getenv("DB_HOST") ?: "127.0.0.1";
            $port = getenv("DB_PORT") ?: "5432";
            $db = getenv("DB_DATABASE") ?: "postgres";
            $user = getenv("DB_USERNAME") ?: "postgres";
            $pass = getenv("DB_PASSWORD") ?: "";
            $sslmode = getenv("DB_SSLMODE") ?: "require";
        }
        $dsn = sprintf("pgsql:host=%s;port=%s;dbname=%s;sslmode=%s", $host, $port, $db, $sslmode);
        try {
            $pdo = new PDO($dsn, $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
            $pdo->exec("CREATE SCHEMA IF NOT EXISTS \"" . $schema . "\"");
        } catch (Throwable $e) {
            fwrite(STDERR, "Schema initialization warning: " . $e->getMessage() . "\n");
        }
    '
fi

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
    php /app/artisan migrate --force
fi

if [ -n "${RUN_SEEDER:-}" ]; then
    php /app/artisan db:seed --class="${RUN_SEEDER}" --force
fi

php /app/artisan config:cache
php /app/artisan route:cache

exec frankenphp run --config /etc/caddy/Caddyfile
