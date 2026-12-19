<?php

namespace App\Services\Auth;

use RuntimeException;

class JwtTokenCodec
{
    /**
     * Encode header and claims into a signed HS256 JWT compact string.
     *
     * @param  array<string, mixed>  $payload
     */
    public function encode(array $payload): string
    {
        $header = [
            'alg' => 'HS256',
            'typ' => 'JWT',
        ];

        $encodedHeader = $this->base64UrlEncode((string) json_encode($header, JSON_THROW_ON_ERROR));
        $encodedPayload = $this->base64UrlEncode((string) json_encode($payload, JSON_THROW_ON_ERROR));
        $signingInput = $encodedHeader.'.'.$encodedPayload;
        $signature = $this->sign($signingInput);

        return $signingInput.'.'.$this->base64UrlEncode($signature);
    }

    /**
     * Decode and cryptographically verify an HS256 JWT without enforcing expiration.
     *
     * @return array<string, mixed>|null
     */
    public function decodeVerified(string $jwt): ?array
    {
        $segments = $this->splitSegments($jwt);
        if ($segments === null) {
            return null;
        }

        [$encodedHeader, $encodedPayload, $encodedSignature] = $segments;
        $header = $this->decodeJsonSegment($encodedHeader);
        $payload = $this->decodeJsonSegment($encodedPayload);
        $signature = $this->base64UrlDecode($encodedSignature);

        if ($header === null || $payload === null || $signature === null) {
            return null;
        }

        // Strict algorithm pinning: explicitly reject `alg: none` or unexpected algorithms
        if (($header['alg'] ?? null) !== 'HS256' || ($header['typ'] ?? null) !== 'JWT') {
            return null;
        }

        $expectedSignature = $this->sign($encodedHeader.'.'.$encodedPayload);
        if (! hash_equals($expectedSignature, $signature)) {
            return null;
        }

        return $payload;
    }

    /**
     * Verify temporal claims, expected token type, and required identity keys.
     *
     * @param  array<string, mixed>  $payload
     */
    public function hasValidClaims(array $payload, string $expectedType, int $nowTimestamp): bool
    {
        if (($payload['typ'] ?? null) !== $expectedType) {
            return false;
        }

        if (empty($payload['sub']) || empty($payload['jti'])) {
            return false;
        }

        if (! $this->isNumericClaim($payload, 'exp') || (int) $payload['exp'] <= $nowTimestamp) {
            return false;
        }

        if ($this->isNumericClaim($payload, 'nbf') && (int) $payload['nbf'] > $nowTimestamp) {
            return false;
        }

        return true;
    }

    /**
     * @return array{0: string, 1: string, 2: string}|null
     */
    private function splitSegments(string $jwt): ?array
    {
        $segments = explode('.', trim($jwt));
        if (count($segments) !== 3) {
            return null;
        }

        if ($segments[0] === '' || $segments[1] === '' || $segments[2] === '') {
            return null;
        }

        return [$segments[0], $segments[1], $segments[2]];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function decodeJsonSegment(string $segment): ?array
    {
        $raw = $this->base64UrlDecode($segment);
        if ($raw === null) {
            return null;
        }

        $decoded = json_decode($raw, true);

        return is_array($decoded) ? $decoded : null;
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function isNumericClaim(array $payload, string $key): bool
    {
        return isset($payload[$key]) && is_numeric($payload[$key]);
    }

    private function sign(string $signingInput): string
    {
        return hash_hmac('sha256', $signingInput, $this->resolveSigningKey(), true);
    }

    private function resolveSigningKey(): string
    {
        $configuredSecret = config('jwt.secret');
        if (is_string($configuredSecret) && trim($configuredSecret) !== '') {
            return trim($configuredSecret);
        }

        $appKey = (string) config('app.key', '');
        if ($appKey === '') {
            throw new RuntimeException('JWT signing key is not configured (set JWT_SECRET or APP_KEY).');
        }

        return hash('sha256', $appKey.'|workbalance-jwt-hs256', true);
    }

    public function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    public function base64UrlDecode(string $data): ?string
    {
        if (! preg_match('/^[A-Za-z0-9\-_]+$/', $data)) {
            return null;
        }

        $remainder = strlen($data) % 4;
        if ($remainder === 1) {
            return null;
        }

        $padded = $remainder > 0 ? $data.str_repeat('=', 4 - $remainder) : $data;
        $decoded = base64_decode(strtr($padded, '-_', '+/'), true);

        return $decoded === false ? null : $decoded;
    }
}
