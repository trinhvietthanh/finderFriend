import * as Crypto from 'expo-crypto';

const INVITE_PATH = 'tracking-invite';

/** Generate a long, random, URL-safe invite token. */
export function generateInviteToken(): string {
  // 32 bytes of randomness, hex-encoded.
  const bytes = Crypto.getRandomBytes(32);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Hash a raw token; only the hash is persisted (see spec 8.2). */
export async function hashToken(token: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, token);
}

/** Build the deep link embedded in the QR code. */
export function buildInviteUrl(token: string): string {
  return `finderfriend://${INVITE_PATH}?token=${token}`;
}

/** Extract an invite token from a scanned QR payload (deep link or raw token). */
export function parseInviteToken(payload: string): string | null {
  const trimmed = payload.trim();
  if (!trimmed) return null;

  // Raw token (hex string) pasted/scanned directly.
  if (/^[a-f0-9]{32,}$/i.test(trimmed)) return trimmed;

  try {
    // Supports finderfriend://tracking-invite?token=... and https://.../invite/...
    const url = new URL(trimmed);
    const tokenParam = url.searchParams.get('token');
    if (tokenParam) return tokenParam;
    const segments = url.pathname.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    if (last && /^[a-f0-9]{8,}$/i.test(last)) return last;
  } catch {
    // not a URL
  }
  return null;
}
