// Infraestrutura: criptografia com Web Crypto (navegador e Node 19+).
//
// Esquema:
//  - Cada participante gera um par de chaves ECDH P-256. A chave privada é guardada
//    cifrada pela senha dele (PBKDF2 + AES-GCM) e nunca sai do navegador em claro.
//  - O sorteio cifra o resultado de cada pessoa com a chave PÚBLICA dela (ECIES:
//    ECDH efêmero + HKDF + AES-GCM). Quem organiza não tem como abrir.
const subtle = globalThis.crypto.subtle;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const PBKDF2_ITERATIONS = 600_000;
const HKDF_INFO = encoder.encode('amigo-secreto-v1');

export class WrongPasswordError extends Error {
  constructor() {
    super('Senha incorreta ou dados corrompidos.');
    this.name = 'WrongPasswordError';
  }
}

// ---------- base64 ----------
export function toBase64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function fromBase64(text) {
  return Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
}

const randomBytes = (length) => globalThis.crypto.getRandomValues(new Uint8Array(length));

// ---------- identidade do participante ----------
/** Gera o par de chaves e protege a chave privada com a senha. */
export async function createIdentity(password) {
  const pair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const publicKey = new Uint8Array(await subtle.exportKey('raw', pair.publicKey));
  const privateKey = new Uint8Array(await subtle.exportKey('pkcs8', pair.privateKey));
  return { publicKey: toBase64(publicKey), vault: await sealWithPassword(password, privateKey) };
}

/** Abre o cofre e devolve a chave privada (bytes PKCS8). */
export async function unlockPrivateKey(password, vault) {
  try {
    return await openWithPassword(password, vault);
  } catch {
    throw new WrongPasswordError();
  }
}

// ---------- cifra para uma chave pública ----------
export async function encryptFor(publicKeyBase64, plaintext) {
  const recipient = await subtle.importKey(
    'raw', fromBase64(publicKeyBase64), { name: 'ECDH', namedCurve: 'P-256' }, false, [],
  );
  const ephemeral = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const aesKey = await deriveSharedKey(ephemeral.privateKey, recipient);
  const iv = randomBytes(12);
  const data = await subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoder.encode(plaintext));
  return {
    ephemeralKey: toBase64(new Uint8Array(await subtle.exportKey('raw', ephemeral.publicKey))),
    iv: toBase64(iv),
    data: toBase64(new Uint8Array(data)),
  };
}

export async function decryptWith(privateKeyBytes, sealed) {
  const privateKey = await subtle.importKey(
    'pkcs8', privateKeyBytes, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits'],
  );
  const ephemeral = await subtle.importKey(
    'raw', fromBase64(sealed.ephemeralKey), { name: 'ECDH', namedCurve: 'P-256' }, false, [],
  );
  const aesKey = await deriveSharedKey(privateKey, ephemeral);
  const plain = await subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(sealed.iv) }, aesKey, fromBase64(sealed.data),
  );
  return decoder.decode(plain);
}

// ---------- internos ----------
async function deriveSharedKey(privateKey, publicKey) {
  const bits = await subtle.deriveBits({ name: 'ECDH', public: publicKey }, privateKey, 256);
  const material = await subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: HKDF_INFO },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

async function passwordKey(password, salt) {
  const material = await subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

async function sealWithPassword(password, bytes) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await passwordKey(password, salt);
  const data = await subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  return { salt: toBase64(salt), iv: toBase64(iv), data: toBase64(new Uint8Array(data)) };
}

async function openWithPassword(password, vault) {
  const key = await passwordKey(password, fromBase64(vault.salt));
  const plain = await subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(vault.iv) }, key, fromBase64(vault.data));
  return new Uint8Array(plain);
}
