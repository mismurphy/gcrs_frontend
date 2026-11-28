import CryptoJS from "crypto-js";

// The API can return its payload encrypted as "<iv-hex>:<ciphertext-base64>"
// (AES-256-CBC). The shared key lives in VITE_RESPONSE_ENCRYPTION_KEY.

const RAW_KEY = import.meta.env.VITE_RESPONSE_ENCRYPTION_KEY || "";

// A 32-character key is used as raw bytes; anything else is hashed to 256 bits.
const getKey = () =>
  RAW_KEY.length === 32
    ? CryptoJS.enc.Utf8.parse(RAW_KEY)
    : CryptoJS.SHA256(RAW_KEY);

const isEncryptedPayload = (value) =>
  typeof value === "string" && /^[0-9a-f]{32}:.+$/i.test(value);

/**
 * Decrypts an "<iv>:<ciphertext>" payload and JSON-parses the result.
 * Anything that is not an encrypted string is returned untouched, so this is
 * safe to call on responses that may or may not be encrypted.
 */
export const decryptPayload = (value) => {
  if (!isEncryptedPayload(value)) return value;
  if (!RAW_KEY) {
    console.error("VITE_RESPONSE_ENCRYPTION_KEY is not set");
    return null;
  }

  const [ivHex, cipherB64] = value.split(":");

  try {
    const plain = CryptoJS.AES.decrypt(
      CryptoJS.lib.CipherParams.create({
        ciphertext: CryptoJS.enc.Base64.parse(cipherB64),
      }),
      getKey(),
      { iv: CryptoJS.enc.Hex.parse(ivHex), mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 }
    ).toString(CryptoJS.enc.Utf8);

    if (!plain) return null;

    try {
      return JSON.parse(plain);
    } catch {
      return plain;
    }
  } catch (error) {
    console.error("Failed to decrypt response payload", error);
    return null;
  }
};

/**
 * Returns the response body with an encrypted `data` field already decrypted.
 * Accepts the axios response, its `data`, or a bare encrypted string.
 */
export const decryptResponse = (res) => {
  const body = res?.data !== undefined ? res.data : res;
  if (isEncryptedPayload(body)) return decryptPayload(body);
  if (body && isEncryptedPayload(body.data)) {
    return { ...body, data: decryptPayload(body.data) };
  }
  return body;
};
