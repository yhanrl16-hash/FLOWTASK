/**
 * FLOWTASK Shield — criptografia autenticada para dados pontuais.
 * Usa Web Crypto API (AES-256-GCM + PBKDF2). Não armazene senhas,
 * chaves ou segredos no frontend. A senha deve ser fornecida em tempo
 * de execução; para dados persistentes multiusuário, use KMS/backend.
 * Não substitui Firebase Security Rules, autenticação ou autorização.
 */
export type SecureEnvelope = {
  version: 1;
  algorithm: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA-256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
};

const ITERATIONS = 310_000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}
async function deriveKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  if (!passphrase || passphrase.length < 12) throw new Error('Informe uma senha forte com pelo menos 12 caracteres.');
  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
export async function encryptText(plaintext: string, passphrase: string): Promise<SecureEnvelope> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, ITERATIONS);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(plaintext));
  return {
    version: 1, algorithm: 'AES-256-GCM', kdf: 'PBKDF2-SHA-256',
    iterations: ITERATIONS, salt: toBase64(salt), iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(ciphertext)),
  };
}
export async function decryptText(envelope: SecureEnvelope, passphrase: string): Promise<string> {
  if (envelope.version !== 1 || envelope.algorithm !== 'AES-256-GCM' ||
      envelope.kdf !== 'PBKDF2-SHA-256' ||
      !Number.isInteger(envelope.iterations) || envelope.iterations < 100_000 || envelope.iterations > 2_000_000) {
    throw new Error('Formato criptográfico não suportado.');
  }
  const salt = new Uint8Array(fromBase64(envelope.salt));
  const iv = new Uint8Array(fromBase64(envelope.iv));
  if (salt.length !== 16 || iv.length !== 12) throw new Error('Envelope criptográfico inválido.');
  const key = await deriveKey(passphrase, salt, envelope.iterations);
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv }, key, new Uint8Array(fromBase64(envelope.ciphertext)),
  );
  return decoder.decode(plaintext);
}
