<?php

namespace Tests\Unit;

use App\Services\Auth\JwtTokenCodec;
use Tests\TestCase;

class JwtTokenCodecTest extends TestCase
{
    public function test_encode_and_decode_verified_round_trip(): void
    {
        config(['jwt.secret' => 'unit-test-secret-key-for-hs256']);
        $codec = new JwtTokenCodec;

        $now = 1_700_000_000;
        $payload = [
            'sub' => '42',
            'jti' => 'abc-123',
            'typ' => 'access',
            'iat' => $now,
            'nbf' => $now,
            'exp' => $now + 3600,
        ];

        $token = $codec->encode($payload);
        $decoded = $codec->decodeVerified($token);

        $this->assertNotNull($decoded);
        $this->assertSame('42', $decoded['sub']);
        $this->assertSame('abc-123', $decoded['jti']);
        $this->assertTrue($codec->hasValidClaims($decoded, 'access', $now + 60));
    }

    public function test_decode_verified_rejects_tampered_signature_and_alg_none(): void
    {
        config(['jwt.secret' => 'unit-test-secret-key-for-hs256']);
        $codec = new JwtTokenCodec;

        $token = $codec->encode([
            'sub' => '1',
            'jti' => 'jti-1',
            'typ' => 'access',
            'exp' => time() + 3600,
        ]);

        [$header, $body] = explode('.', $token);
        $this->assertNull($codec->decodeVerified("{$header}.{$body}.invalid-signature"));

        $algNoneHeader = $codec->base64UrlEncode((string) json_encode(['alg' => 'none', 'typ' => 'JWT']));
        $this->assertNull($codec->decodeVerified("{$algNoneHeader}.{$body}."));
        $this->assertNull($codec->decodeVerified('not-a-jwt'));
    }

    public function test_has_valid_claims_rejects_expired_not_before_and_wrong_type(): void
    {
        $codec = new JwtTokenCodec;
        $now = 1_700_000_000;

        $this->assertFalse($codec->hasValidClaims([
            'sub' => '1', 'jti' => 'j1', 'typ' => 'access', 'exp' => $now - 1,
        ], 'access', $now));

        $this->assertFalse($codec->hasValidClaims([
            'sub' => '1', 'jti' => 'j1', 'typ' => 'access', 'exp' => $now + 600, 'nbf' => $now + 60,
        ], 'access', $now));

        $this->assertFalse($codec->hasValidClaims([
            'sub' => '1', 'jti' => 'j1', 'typ' => 'refresh', 'exp' => $now + 600,
        ], 'access', $now));

        $this->assertFalse($codec->hasValidClaims([
            'sub' => '', 'jti' => 'j1', 'typ' => 'access', 'exp' => $now + 600,
        ], 'access', $now));
    }
}
