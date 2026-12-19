<?php

namespace App\Services;

use App\Models\JwtRevokedToken;
use App\Models\UserAccount;
use App\Services\Auth\JwtTokenCodec;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class JwtService
{
    public const TYPE_ACCESS = 'access';

    public const TYPE_REFRESH = 'refresh';

    private readonly JwtTokenCodec $codec;

    public function __construct(?JwtTokenCodec $codec = null)
    {
        $this->codec = $codec ?? new JwtTokenCodec;
    }

    /**
     * Issue a signed HS256 Access Token for the given user account.
     *
     * @return array{token: string, jti: string, expires_in: int, expires_at: int}
     */
    public function issueAccessToken(UserAccount $user, ?int $ttlSeconds = null): array
    {
        $ttl = $ttlSeconds ?? max(60, (int) config('jwt.access_ttl', 3600));

        return $this->issueToken($user, self::TYPE_ACCESS, $ttl);
    }

    /**
     * Issue a signed HS256 Refresh Token for the given user account.
     *
     * @return array{token: string, jti: string, expires_in: int, expires_at: int}
     */
    public function issueRefreshToken(UserAccount $user, ?int $ttlSeconds = null): array
    {
        $ttl = $ttlSeconds ?? max(300, (int) config('jwt.refresh_ttl', 1209600));

        return $this->issueToken($user, self::TYPE_REFRESH, $ttl);
    }

    /**
     * Issue a complete Access + Refresh JWT pair with backwards-compatible `token` alias.
     *
     * @return array{
     *     token: string,
     *     access_token: string,
     *     refresh_token: string,
     *     token_type: string,
     *     expires_in: int,
     *     refresh_expires_in: int
     * }
     */
    public function issueTokenPair(UserAccount $user): array
    {
        $access = $this->issueAccessToken($user);
        $refresh = $this->issueRefreshToken($user);

        return [
            'token' => $access['token'],
            'access_token' => $access['token'],
            'refresh_token' => $refresh['token'],
            'token_type' => 'Bearer',
            'expires_in' => $access['expires_in'],
            'refresh_expires_in' => $refresh['expires_in'],
        ];
    }

    /**
     * Decode, verify HS256 signature, validate claims & type, and check revocation list.
     *
     * @return array<string, mixed>|null
     */
    public function parseAndValidate(string $jwt, string $expectedType = self::TYPE_ACCESS): ?array
    {
        $payload = $this->codec->decodeVerified($jwt);
        if ($payload === null) {
            return null;
        }

        if (! $this->codec->hasValidClaims($payload, $expectedType, now()->timestamp)) {
            return null;
        }

        return $this->isRevoked((string) $payload['jti']) ? null : $payload;
    }

    /**
     * Revoke a valid JWT by recording its `jti` in `jwt_revoked_tokens`.
     * Silently ignores malformed or already-revoked tokens so logout stays idempotent.
     */
    public function revokeToken(?string $jwt, ?string $expectedType = null): bool
    {
        if (! is_string($jwt) || trim($jwt) === '') {
            return false;
        }

        $payload = $this->codec->decodeVerified($jwt);
        if ($payload === null) {
            return false;
        }

        $meta = $this->extractRevocationMeta($payload, $expectedType);
        if ($meta === null) {
            return false;
        }

        $this->recordRevocation($meta);

        return true;
    }

    /**
     * Validate a refresh token, revoke it (single-use rotation), and return a fresh
     * token pair along with the authenticated active UserAccount.
     *
     * @return array{user: UserAccount, tokens: array<string, mixed>}|null
     */
    public function rotateRefreshToken(string $refreshJwt): ?array
    {
        $payload = $this->parseAndValidate($refreshJwt, self::TYPE_REFRESH);
        if ($payload === null) {
            return null;
        }

        $user = UserAccount::with(['employee.department', 'employee.position', 'employee.employmentType'])
            ->find((int) $payload['sub']);

        if (! $user || ! $user->is_active) {
            return null;
        }

        return DB::transaction(function () use ($refreshJwt, $payload, $user): ?array {
            if ($this->isRevoked((string) $payload['jti'])) {
                return null;
            }

            $this->revokeToken($refreshJwt, self::TYPE_REFRESH);

            return [
                'user' => $user,
                'tokens' => $this->issueTokenPair($user),
            ];
        });
    }

    public function isRevoked(string $jti): bool
    {
        return JwtRevokedToken::query()
            ->where('jti', $jti)
            ->exists();
    }

    /**
     * @return array{token: string, jti: string, expires_in: int, expires_at: int}
     */
    private function issueToken(UserAccount $user, string $type, int $ttl): array
    {
        $now = now()->timestamp;
        $exp = $now + $ttl;
        $jti = (string) Str::uuid();

        $payload = [
            'iss' => (string) config('jwt.issuer', config('app.url', 'http://localhost:8000')),
            'sub' => (string) $user->id,
            'iat' => $now,
            'nbf' => $now,
            'exp' => $exp,
            'jti' => $jti,
            'typ' => $type,
            'role' => $user->role,
            'email' => $user->email,
        ];

        return [
            'token' => $this->codec->encode($payload),
            'jti' => $jti,
            'expires_in' => $ttl,
            'expires_at' => $exp,
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array{jti: string, token_type: string, sub_id: int|null, expires_at: Carbon}|null
     */
    private function extractRevocationMeta(array $payload, ?string $expectedType): ?array
    {
        $tokenType = (string) ($payload['typ'] ?? self::TYPE_ACCESS);
        if ($expectedType !== null && $tokenType !== $expectedType) {
            return null;
        }

        if (! in_array($tokenType, [self::TYPE_ACCESS, self::TYPE_REFRESH], true)) {
            return null;
        }

        $jti = (string) ($payload['jti'] ?? '');
        if ($jti === '') {
            return null;
        }

        $subId = is_numeric($payload['sub'] ?? null) ? (int) $payload['sub'] : null;
        $expiresAt = isset($payload['exp']) && is_numeric($payload['exp'])
            ? Carbon::createFromTimestamp((int) $payload['exp'])
            : now()->addHour();

        return [
            'jti' => $jti,
            'token_type' => $tokenType,
            'sub_id' => $subId,
            'expires_at' => $expiresAt,
        ];
    }

    /**
     * @param  array{jti: string, token_type: string, sub_id: int|null, expires_at: Carbon}  $meta
     */
    private function recordRevocation(array $meta): void
    {
        $userExists = $meta['sub_id'] !== null && UserAccount::whereKey($meta['sub_id'])->exists();

        JwtRevokedToken::firstOrCreate(
            ['jti' => $meta['jti']],
            [
                'user_account_id' => $userExists ? $meta['sub_id'] : null,
                'token_type' => $meta['token_type'],
                'expires_at' => $meta['expires_at'],
                'revoked_at' => now(),
            ]
        );
    }
}
