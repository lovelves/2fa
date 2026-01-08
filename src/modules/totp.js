// TOTP Generator module
// Implements RFC 6238 TOTP algorithm with HMAC-SHA1

import { base32Decode } from './base32.js';

const TIME_STEP = 30; // 30 seconds

/**
 * SHA-1 implementation for HMAC
 * Based on RFC 3174
 */
function sha1(message) {
  // Convert message to array of 32-bit words
  const msgLen = message.length;
  const wordArray = [];
  
  for (let i = 0; i < msgLen; i++) {
    wordArray[i >> 2] |= message[i] << (24 - (i % 4) * 8);
  }
  
  // Append padding
  wordArray[msgLen >> 2] |= 0x80 << (24 - (msgLen % 4) * 8);
  
  // Ensure array is long enough for length field
  const totalLen = Math.ceil((msgLen + 9) / 64) * 16;
  while (wordArray.length < totalLen) {
    wordArray.push(0);
  }
  
  // Append length in bits
  wordArray[totalLen - 1] = msgLen * 8;
  
  // Initialize hash values
  let h0 = 0x67452301;
  let h1 = 0xEFCDAB89;
  let h2 = 0x98BADCFE;
  let h3 = 0x10325476;
  let h4 = 0xC3D2E1F0;
  
  // Process each 512-bit block
  for (let i = 0; i < wordArray.length; i += 16) {
    const w = [];
    
    // Copy block to w[0..15]
    for (let j = 0; j < 16; j++) {
      w[j] = wordArray[i + j] | 0;
    }

    // Extend to w[16..79]
    for (let j = 16; j < 80; j++) {
      const n = w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16];
      w[j] = (n << 1) | (n >>> 31);
    }
    
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    
    for (let j = 0; j < 80; j++) {
      let f, k;
      
      if (j < 20) {
        f = (b & c) | ((~b) & d);
        k = 0x5A827999;
      } else if (j < 40) {
        f = b ^ c ^ d;
        k = 0x6ED9EBA1;
      } else if (j < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8F1BBCDC;
      } else {
        f = b ^ c ^ d;
        k = 0xCA62C1D6;
      }
      
      const temp = ((a << 5) | (a >>> 27)) + f + e + k + w[j];
      e = d;
      d = c;
      c = (b << 30) | (b >>> 2);
      b = a;
      a = temp | 0;
    }
    
    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
  }
  
  // Convert to byte array
  const hash = new Uint8Array(20);
  for (let i = 0; i < 5; i++) {
    const h = [h0, h1, h2, h3, h4][i];
    hash[i * 4] = (h >>> 24) & 0xff;
    hash[i * 4 + 1] = (h >>> 16) & 0xff;
    hash[i * 4 + 2] = (h >>> 8) & 0xff;
    hash[i * 4 + 3] = h & 0xff;
  }
  
  return hash;
}


/**
 * HMAC-SHA1 implementation
 * Based on RFC 2104
 * @param {Uint8Array} key - The secret key
 * @param {Uint8Array} message - The message to authenticate
 * @returns {Uint8Array} - 20-byte HMAC-SHA1 result
 */
function hmacSha1(key, message) {
  const blockSize = 64;
  
  // If key is longer than block size, hash it
  let keyBytes = key;
  if (keyBytes.length > blockSize) {
    keyBytes = sha1(keyBytes);
  }
  
  // Pad key to block size
  const paddedKey = new Uint8Array(blockSize);
  paddedKey.set(keyBytes);
  
  // Create inner and outer padding
  const innerPad = new Uint8Array(blockSize);
  const outerPad = new Uint8Array(blockSize);
  
  for (let i = 0; i < blockSize; i++) {
    innerPad[i] = paddedKey[i] ^ 0x36;
    outerPad[i] = paddedKey[i] ^ 0x5c;
  }
  
  // Inner hash: SHA1(innerPad || message)
  const innerData = new Uint8Array(blockSize + message.length);
  innerData.set(innerPad);
  innerData.set(message, blockSize);
  const innerHash = sha1(innerData);
  
  // Outer hash: SHA1(outerPad || innerHash)
  const outerData = new Uint8Array(blockSize + 20);
  outerData.set(outerPad);
  outerData.set(innerHash, blockSize);
  
  return sha1(outerData);
}


/**
 * Convert a number to an 8-byte big-endian array
 * @param {number} num - The number to convert
 * @returns {Uint8Array} - 8-byte array
 */
function numberToBytes(num) {
  const bytes = new Uint8Array(8);
  for (let i = 7; i >= 0; i--) {
    bytes[i] = num & 0xff;
    num = Math.floor(num / 256);
  }
  return bytes;
}

/**
 * Dynamic truncation as per RFC 4226
 * @param {Uint8Array} hmac - 20-byte HMAC result
 * @returns {number} - 6-digit code as number
 */
function dynamicTruncate(hmac) {
  // Get offset from last nibble
  const offset = hmac[19] & 0x0f;
  
  // Extract 4 bytes starting at offset
  const code = 
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  
  // Return 6-digit code
  return code % 1000000;
}

/**
 * Generate TOTP code
 * @param {string} secret - Base32 encoded secret key
 * @param {number} [timestamp] - Unix timestamp in milliseconds (defaults to current time)
 * @returns {string} - 6-digit TOTP code
 */
export function generateCode(secret, timestamp) {
  // Use current time if not provided
  const time = timestamp !== undefined ? timestamp : Date.now();
  
  // Calculate time counter (number of TIME_STEP intervals since epoch)
  const counter = Math.floor(time / 1000 / TIME_STEP);
  
  // Decode the Base32 secret
  const keyBytes = base32Decode(secret);
  
  // Convert counter to 8-byte array
  const counterBytes = numberToBytes(counter);
  
  // Calculate HMAC-SHA1
  const hmac = hmacSha1(keyBytes, counterBytes);
  
  // Dynamic truncation to get 6-digit code
  const code = dynamicTruncate(hmac);
  
  // Pad with leading zeros if necessary
  return code.toString().padStart(6, '0');
}

/**
 * Get remaining seconds until next code refresh
 * @param {number} [timestamp] - Unix timestamp in milliseconds (defaults to current time)
 * @returns {number} - Seconds remaining (0-30)
 */
export function getRemainingSeconds(timestamp) {
  const time = timestamp !== undefined ? timestamp : Date.now();
  const seconds = Math.floor(time / 1000);
  return TIME_STEP - (seconds % TIME_STEP);
}

// Export for testing
export { hmacSha1, sha1, TIME_STEP };
