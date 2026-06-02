// const crypto = require('crypto');
import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-cbc';

/**
 * Encrypt PII data object with Base64 key & IV.
 * Serialises the object to JSON before encrypting.
 * Returns null if encryption fails.
 * @param {object} dataObj - Object to encrypt
 * @param {string} keyBase64 - 32-byte AES-256 key encoded as Base64
 * @param {string} ivBase64 - 16-byte IV encoded as Base64
 * @returns {string|null}
 */
export function encryptPII(dataObj: object, keyBase64: string, ivBase64: string) {
  try {
      const jsonStr = JSON.stringify(dataObj);

      const key = Buffer.from(keyBase64, 'base64');
      const iv = Buffer.from(ivBase64, 'base64');

      const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
      let encrypted = cipher.update(jsonStr, 'utf8', 'base64');
      encrypted += cipher.final('base64');

      return encrypted;
  } catch (err) {
      console.error('[encryptor] PII encryption failed:', err instanceof Error ? err.message : err);
      return null;
  }
}

/**
* Decrypt PII ciphertext back to its original object.
* Returns null if decryption or JSON parsing fails.
* @param {string} cipherText - Base64-encoded cipher text
* @param {string} keyBase64 - 32-byte AES-256 key encoded as Base64
* @param {string} ivBase64 - 16-byte IV encoded as Base64
* @returns {object|null}
*/
export function decryptPII(cipherText: string, keyBase64: string, ivBase64: string) {
  try {
      const key = Buffer.from(keyBase64, 'base64');
      const iv = Buffer.from(ivBase64, 'base64');

      const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
      let decrypted = decipher.update(cipherText, 'base64', 'utf8');
      decrypted += decipher.final('utf8');

      return JSON.parse(decrypted);
  } catch (err) {
      console.error('[encryptor] PII decryption failed:', err instanceof Error ? err.message : err);
      return null;
  }
}
