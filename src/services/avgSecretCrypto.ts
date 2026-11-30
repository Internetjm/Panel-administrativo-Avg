import crypto from 'crypto';
import net from 'net';
import { env } from '../config/env';

const CIPHER_ALGO = 'aes-256-gcm';
const KEY_SALT = 'avg-vpn-vps-apikey-v1-salt';

// Runtime ephemeral fallback key only if neither SESSION_SECRET nor JWT_KEY is set
const EPHEMERAL_FALLBACK = crypto.randomBytes(32).toString('hex');

function getDerivedKey(): Buffer {
  const secretSource = env.SESSION_SECRET || env.JWT_KEY || EPHEMERAL_FALLBACK;
  return crypto.scryptSync(secretSource, KEY_SALT, 32);
}

/**
 * Encrypts a VPS API key using AES-256-GCM.
 * Stored format: v1:<iv_hex>:<authTag_hex>:<ciphertext_hex>
 */
export function encryptSecret(plaintext: string): string {
  const trimmed = plaintext.trim();
  if (!trimmed) return '';
  const key = getDerivedKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(CIPHER_ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts an AES-256-GCM stored VPS API key.
 */
export function decryptSecret(stored: string): string {
  if (!stored) return '';
  if (!stored.startsWith('v1:')) {
    // Legacy plaintext fallback if migrated manually
    return stored;
  }
  const parts = stored.split(':');
  if (parts.length !== 4) return '';
  const [, ivHex, tagHex, ctHex] = parts;
  try {
    const key = getDerivedKey();
    const decipher = crypto.createDecipheriv(CIPHER_ALGO, key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(ctHex, 'hex')),
      decipher.final()
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

/**
 * Returns a safe masked representation of an API key (never reveals the full key).
 */
export function maskApiKey(plaintext: string): string {
  const trimmed = (plaintext || '').trim();
  if (!trimmed) return '';
  if (trimmed.length <= 4) return '••••••••';
  return `••••••••${trimmed.slice(-4)}`;
}

/**
 * Constant-time string comparison for API keys.
 */
export function timingSafeKeyEquals(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Checks if an IPv4 address falls in loopback, private, link-local, or unspecified ranges.
 */
function isPrivateOrLoopbackIPv4(ip: string): boolean {
  const parts = ip.split('.').map(n => parseInt(n, 10));
  if (parts.length !== 4 || parts.some(n => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  return false;
}

/**
 * Validates that a VPS URL is safe to connect to (http/https only, blocks metadata/loopback/private hosts unless explicitly opted-in via env).
 */
export function validateVpsUrl(rawUrl: string): { valid: boolean; normalized?: string; error?: string } {
  const trimmed = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    return { valid: false, error: 'La URL del VPS es obligatoria.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'URL inválida. Debe iniciar con https:// o http://.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Solo se permiten URLs con protocolo http:// o https://.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: 'La URL del VPS no debe incluir credenciales embebidas.' };
  }

  const rawHost = parsed.hostname.toLowerCase();
  const host = rawHost.replace(/^\[|\]$/g, '');
  if (!host) {
    return { valid: false, error: 'La URL debe contener un dominio o IP válida.' };
  }

  // Always block cloud metadata endpoint
  if (host === '169.254.169.254' || host === 'metadata.google.internal' || host === 'metadata') {
    return { valid: false, error: 'Host de metadatos no permitido.' };
  }

  if (!env.ALLOW_PRIVATE_VPS_URLS) {
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host === '::'
    ) {
      return { valid: false, error: 'No se permiten direcciones locales o internas como URL de VPS.' };
    }

    const ipType = net.isIP(host);
    if (ipType === 4 && isPrivateOrLoopbackIPv4(host)) {
      return { valid: false, error: 'No se permiten IPs privadas o loopback como URL de VPS.' };
    }
    if (ipType === 6) {
      const lower = host.toLowerCase();
      if (
        lower === '::1' ||
        lower === '::' ||
        lower.startsWith('fc') ||
        lower.startsWith('fd') ||
        lower.startsWith('fe80') ||
        lower.startsWith('::ffff:')
      ) {
        return { valid: false, error: 'No se permiten direcciones IPv6 privadas, mapeadas o link-local.' };
      }
    }
  }

  const normalized = `${parsed.protocol}//${parsed.host}${parsed.pathname.replace(/\/+$/, '')}`;
  return { valid: true, normalized };
}
