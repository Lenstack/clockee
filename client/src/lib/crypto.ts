/**
 * Utilidades de encriptación usando Web Crypto API
 * Implementa AES-GCM para encriptación autenticada
 */

/**
 * Convierte una clave hexadecimal a CryptoKey
 */
async function importKey(hexKey: string): Promise<CryptoKey> {
  const keyData = new Uint8Array(
    hexKey.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16)),
  );

  return crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/**
 * Encripta un string usando AES-GCM
 * @param plaintext - Texto a encriptar
 * @param hexKey - Clave de encriptación en formato hexadecimal
 * @returns String Base64 que contiene IV + ciphertext + auth tag
 */
export async function encrypt(
  plaintext: string,
  hexKey: string,
): Promise<string> {
  try {
    // Importar la clave
    const key = await importKey(hexKey);

    // Generar IV aleatorio (12 bytes es lo recomendado para GCM)
    const iv = crypto.getRandomValues(new Uint8Array(12));

    // Convertir plaintext a bytes
    const encoder = new TextEncoder();
    const data = encoder.encode(plaintext);

    // Encriptar
    const ciphertext = await crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv: iv,
        tagLength: 128, // 128-bit authentication tag
      },
      key,
      data,
    );

    // Combinar IV + ciphertext (GCM incluye el auth tag automáticamente)
    const combined = new Uint8Array(iv.length + ciphertext.byteLength);
    combined.set(iv, 0);
    combined.set(new Uint8Array(ciphertext), iv.length);

    // Convertir a Base64 para almacenamiento
    return arrayBufferToBase64(combined);
  } catch (error) {
    throw new Error(
      `Encryption failed: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
}

/**
 * Desencripta un string encriptado con AES-GCM
 * @param encryptedBase64 - String Base64 que contiene IV + ciphertext + auth tag
 * @param hexKey - Clave de encriptación en formato hexadecimal
 * @returns Texto desencriptado
 */
export async function decrypt(
  encryptedBase64: string,
  hexKey: string,
): Promise<string> {
  try {
    // Importar la clave
    const key = await importKey(hexKey);

    // Convertir de Base64 a bytes
    const combined = base64ToArrayBuffer(encryptedBase64);

    // Extraer IV y ciphertext
    const iv = combined.slice(0, 12);
    const ciphertext = combined.slice(12);

    // Desencriptar
    const decrypted = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: iv,
        tagLength: 128,
      },
      key,
      ciphertext,
    );

    // Convertir bytes a string
    const decoder = new TextDecoder();
    return decoder.decode(decrypted);
  } catch (error) {
    // La desencriptación puede fallar si el auth tag no coincide (datos manipulados)
    // o si la clave es incorrecta
    throw new Error(
      `Decryption failed: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
}

/**
 * Convierte ArrayBuffer a Base64
 */
function arrayBufferToBase64(buffer: Uint8Array): string {
  let binary = "";
  const len = buffer.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(buffer[i]);
  }
  return btoa(binary);
}

/**
 * Convierte Base64 a ArrayBuffer
 */
function base64ToArrayBuffer(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Genera una nueva clave de encriptación aleatoria
 * @returns Clave en formato hexadecimal (64 caracteres = 256 bits)
 */
export async function generateEncryptionKey(): Promise<string> {
  const key = await crypto.subtle.generateKey(
    {
      name: "AES-GCM",
      length: 256,
    },
    true,
    ["encrypt", "decrypt"],
  );

  const exported = await crypto.subtle.exportKey("raw", key);
  const bytes = new Uint8Array(exported);

  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}
