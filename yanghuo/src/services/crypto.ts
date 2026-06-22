// Web Crypto API based encryption for API keys
// Uses AES-GCM with a derived key from a fixed salt (for simplicity)
// Note: This is not production-grade security but protects against casual inspection

const ALGO = 'AES-GCM';
const KEY_ALGO = 'PBKDF2';
const SALT = new Uint8Array([199, 155, 43, 88, 201, 33, 77, 119, 210, 55, 14, 89, 160, 221, 66, 178]);
const ITERATIONS = 100000;
const KEY_LENGTH = 256;

let cachedKey: CryptoKey | null = null;
let keyPromise: Promise<CryptoKey> | null = null;

async function getOrCreateKey(): Promise<CryptoKey> {
  if (cachedKey) return cachedKey;
  if (keyPromise) return keyPromise;

  keyPromise = (async () => {
    // Derive a key from a client-side secret: browser fingerprint + app name
    const secret = `yanghuo-v1-${navigator.language}-${navigator.hardwareConcurrency || 4}`;
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(secret),
      'PBKDF2',
      false,
      ['deriveKey'],
    );
    cachedKey = await crypto.subtle.deriveKey(
      { name: KEY_ALGO, salt: SALT, iterations: ITERATIONS, hash: 'SHA-256' },
      keyMaterial,
      { name: ALGO, length: KEY_LENGTH },
      false,
      ['encrypt', 'decrypt'],
    );
    return cachedKey;
  })();

  return keyPromise;
}

export async function encryptKey(plaintext: string): Promise<string> {
  if (!plaintext) return '';
  try {
    const key = await getOrCreateKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(plaintext);
    const encrypted = await crypto.subtle.encrypt(
      { name: ALGO, iv },
      key,
      encoded,
    );
    // Combine IV + ciphertext as base64
    const combined = new Uint8Array(iv.length + encrypted.byteLength);
    combined.set(iv);
    combined.set(new Uint8Array(encrypted), iv.length);
    return btoa(String.fromCharCode(...combined));
  } catch (e) {
    console.warn('Encryption failed, storing in plaintext:', e);
    return btoa(plaintext); // Fallback: base64 encode (not secure but better than plain)
  }
}

export async function decryptKey(encrypted: string): Promise<string> {
  if (!encrypted) return '';
  try {
    const key = await getOrCreateKey();
    const combined = Uint8Array.from(atob(encrypted), c => c.charCodeAt(0));
    const iv = combined.slice(0, 12);
    const ciphertext = combined.slice(12);
    const decrypted = await crypto.subtle.decrypt(
      { name: ALGO, iv },
      key,
      ciphertext,
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    // Try fallback: was stored as plain base64 (pre-encryption)
    try {
      return atob(encrypted);
    } catch {
      return encrypted; // Already plaintext
    }
  }
}
