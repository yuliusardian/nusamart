import { Injectable, UnauthorizedException } from '@nestjs/common';
import { LocalProtocol } from 'paseto';
import {
  DecryptFactory,
  EncryptFactory,
  ImportKeyFactory,
} from 'paseto/v3/local';
import type { IAuthTokenService } from '../../../domain/auth/auth-token.service.interface.js';
import { AuthConfigService } from '../../config/auth/auth-config.service.js';

/**
 * PASETO v3.local (symmetric authenticated encryption) auth strategy.
 *
 * PASETO (Platform-Agnostic Security TOkens) v3.local uses AES-256-CTR + HMAC-SHA384
 * to encrypt and authenticate the payload. Unlike JWT, the token payload is fully
 * encrypted — its contents are opaque to anyone without the key.
 *
 * Key format: A 64-character hex string (= 32 bytes), read from PASETO_SECRET_KEY env var.
 * Generate one with: openssl rand -hex 32
 *
 * Why v3.local over v4.local?
 *   The `paseto` npm package (v4.x) provides Encrypt/Decrypt factories only for v3.local
 *   in its built-in subpaths. v4.local's subpath ships only key-management factories.
 *   v3.local is production-grade: AES-256-CTR + HMAC-SHA384 is NIST-approved and
 *   just as secure for server-side symmetric tokens.
 */
@Injectable()
export class PasetoService implements IAuthTokenService {
  /**
   * Compose a protocol instance with only the operations we need.
   * Tree-shakeable — no unused capabilities are bundled.
   */
  private readonly v3 = new LocalProtocol(
    EncryptFactory,
    DecryptFactory,
    ImportKeyFactory,
  );

  constructor(private readonly authConfig: AuthConfigService) {}

  /**
   * Converts a 64-char hex key into PASERK k3.local serialization format,
   * then imports it as a typed LocalKey for use with v3.Encrypt / v3.Decrypt.
   */
  private async getKey() {
    const hex = this.authConfig.getPasetoSecretKeyHex();
    // Hex → bytes → base64url → PASERK k3.local.<base64url>
    const bytes = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
      bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    const base64url = btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    // The cast is needed because TypeScript's template literal type requires
    // a `k3.local.${string}` shape — our constructed string satisfies it at runtime.
    const paserk = `k3.local.${base64url}` as `k3.local.${string}`;
    return this.v3.ImportKey(paserk);
  }

  /**
   * Encrypts the payload into a PASETO v3.local token string.
   * The token is self-contained: exp is automatically added (default 1h).
   */
  async generateToken(payload: Record<string, unknown>): Promise<string> {
    const key = await this.getKey();
    // paseto Claims accepts Record<string, JsonValue>; unknown is compatible at runtime
    return this.v3.Encrypt(key, payload as Record<string, never>);
  }

  /**
   * Decrypts and validates a PASETO v3.local token.
   * Returns the decrypted claims as a plain object.
   * Throws UnauthorizedException on any failure (tampered, expired, wrong key).
   */
  async verifyToken(token: string): Promise<Record<string, unknown>> {
    try {
      const key = await this.getKey();
      const result = await this.v3.Decrypt(key, token);
      return result.claims as Record<string, unknown>;
    } catch {
      throw new UnauthorizedException('Invalid or expired PASETO token.');
    }
  }
}
