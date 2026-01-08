// Base32 decoder module
// Implements RFC 4648 Base32 decoding

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const BASE32_LOOKUP = new Map();

// Build lookup table for decoding
for (let i = 0; i < BASE32_ALPHABET.length; i++) {
  BASE32_LOOKUP.set(BASE32_ALPHABET[i], i);
}

/**
 * Validates if a string is valid Base32 encoded
 * @param {string} input - The string to validate
 * @returns {boolean} - True if valid Base32, false otherwise
 */
export function isValidBase32(input) {
  if (typeof input !== 'string' || input.length === 0) {
    return false;
  }

  // Remove padding and convert to uppercase for validation
  const normalized = input.toUpperCase().replace(/=+$/, '');
  
  if (normalized.length === 0) {
    return false;
  }

  // Check all characters are valid Base32 characters
  for (const char of normalized) {
    if (!BASE32_LOOKUP.has(char)) {
      return false;
    }
  }

  return true;
}

/**
 * Decodes a Base32 encoded string to a Uint8Array
 * @param {string} input - Base32 encoded string
 * @returns {Uint8Array} - Decoded bytes
 * @throws {Error} - If input is invalid Base32
 */
export function base32Decode(input) {
  if (typeof input !== 'string' || input.length === 0) {
    throw new Error('Invalid Base32 input: empty or not a string');
  }

  // Convert to uppercase and remove padding
  const normalized = input.toUpperCase().replace(/=+$/, '');
  
  if (normalized.length === 0) {
    throw new Error('Invalid Base32 input: empty after removing padding');
  }

  // Validate all characters
  for (const char of normalized) {
    if (!BASE32_LOOKUP.has(char)) {
      throw new Error(`Invalid Base32 character: ${char}`);
    }
  }

  // Calculate output length
  // Each 8 Base32 characters = 5 bytes
  // Partial groups: 2 chars = 1 byte, 4 chars = 2 bytes, 5 chars = 3 bytes, 7 chars = 4 bytes
  const outputLength = Math.floor((normalized.length * 5) / 8);
  const output = new Uint8Array(outputLength);

  let bits = 0;
  let value = 0;
  let outputIndex = 0;

  for (const char of normalized) {
    value = (value << 5) | BASE32_LOOKUP.get(char);
    bits += 5;

    if (bits >= 8) {
      bits -= 8;
      output[outputIndex++] = (value >>> bits) & 0xff;
    }
  }

  return output;
}
