/**
 * Base32 Decoder Tests
 * Feature: 2fa-authenticator
 * 
 * Tests for Base32 decoding functionality
 */

import fc from 'fast-check';
import { base32Decode, isValidBase32 } from '../modules/base32.js';

describe('Base32 Decoder', () => {
  describe('isValidBase32', () => {
    test('returns true for valid Base32 strings', () => {
      expect(isValidBase32('JBSWY3DPEHPK3PXP')).toBe(true);
      expect(isValidBase32('GEZDGNBVGY3TQOJQ')).toBe(true);
      expect(isValidBase32('MFRGGZDFMY')).toBe(true);
    });

    test('handles lowercase input', () => {
      expect(isValidBase32('jbswy3dpehpk3pxp')).toBe(true);
      expect(isValidBase32('gezdgnbvgy3tqojq')).toBe(true);
    });

    test('handles mixed case input', () => {
      expect(isValidBase32('JbSwY3DpEhPk3PxP')).toBe(true);
    });

    test('handles padding characters', () => {
      expect(isValidBase32('MFRGGZDFMY======')).toBe(true);
      expect(isValidBase32('ME======')).toBe(true);
    });

    test('returns false for empty string', () => {
      expect(isValidBase32('')).toBe(false);
    });

    test('returns false for non-string input', () => {
      expect(isValidBase32(null)).toBe(false);
      expect(isValidBase32(undefined)).toBe(false);
      expect(isValidBase32(123)).toBe(false);
    });

    test('returns false for invalid characters', () => {
      expect(isValidBase32('JBSWY3DPEHPK3PXP!')).toBe(false);
      expect(isValidBase32('JBSWY3DPEHPK3PXP0')).toBe(false);
      expect(isValidBase32('JBSWY3DPEHPK3PXP1')).toBe(false);
      expect(isValidBase32('JBSWY3DPEHPK3PXP8')).toBe(false);
      expect(isValidBase32('JBSWY3DPEHPK3PXP9')).toBe(false);
    });

    test('returns false for only padding', () => {
      expect(isValidBase32('========')).toBe(false);
    });
  });

  describe('base32Decode', () => {
    // Helper to convert Uint8Array to string
    const bytesToString = (bytes) => {
      return Array.from(bytes).map(b => String.fromCharCode(b)).join('');
    };

    test('decodes known test vectors correctly', () => {
      // RFC 4648 test vectors
      // "foobar" = MZXW6YTBOI======
      const result = base32Decode('MZXW6YTBOI');
      expect(bytesToString(result)).toBe('foobar');
    });

    test('decodes "test" correctly', () => {
      // "test" in Base32 is ORSXG5A=
      const result = base32Decode('ORSXG5A');
      expect(bytesToString(result)).toBe('test');
    });

    test('decodes with padding', () => {
      const result = base32Decode('ORSXG5A=');
      expect(bytesToString(result)).toBe('test');
    });

    test('handles lowercase input', () => {
      const result = base32Decode('mzxw6ytboi');
      expect(bytesToString(result)).toBe('foobar');
    });

    test('handles mixed case input', () => {
      const result = base32Decode('MzXw6YtBoI');
      expect(bytesToString(result)).toBe('foobar');
    });

    test('throws error for empty string', () => {
      expect(() => base32Decode('')).toThrow('Invalid Base32 input');
    });

    test('throws error for non-string input', () => {
      expect(() => base32Decode(null)).toThrow('Invalid Base32 input');
      expect(() => base32Decode(undefined)).toThrow('Invalid Base32 input');
    });

    test('throws error for invalid characters', () => {
      expect(() => base32Decode('JBSWY3DPEHPK3PXP!')).toThrow('Invalid Base32 character');
      expect(() => base32Decode('JBSWY3DPEHPK3PXP0')).toThrow('Invalid Base32 character');
      expect(() => base32Decode('JBSWY3DPEHPK3PXP1')).toThrow('Invalid Base32 character');
    });

    test('throws error for only padding', () => {
      expect(() => base32Decode('========')).toThrow('Invalid Base32 input');
    });

    test('decodes TOTP-style secrets correctly', () => {
      // Common TOTP secret format
      const secret = 'JBSWY3DPEHPK3PXP';
      const result = base32Decode(secret);
      // Should decode to "Hello!World" (10 bytes)
      expect(result.length).toBe(10);
    });
  });

  describe('Property 7: Invalid Key Rejection', () => {
    /**
     * Feature: 2fa-authenticator, Property 7: Invalid Key Rejection
     * Validates: Requirements 1.3
     * 
     * For any string that is not a valid Base32-encoded secret (including empty strings,
     * strings with invalid characters, or strings with incorrect padding), the Key_Manager
     * SHALL reject the input and not add it to storage.
     */
    test('rejects empty strings', () => {
      fc.assert(
        fc.property(fc.constant(''), (emptyStr) => {
          expect(isValidBase32(emptyStr)).toBe(false);
          expect(() => base32Decode(emptyStr)).toThrow();
        }),
        { numRuns: 1 }
      );
    });

    test('rejects strings with invalid characters (0, 1, 8, 9, special chars)', () => {
      // Generate strings containing invalid Base32 characters
      const invalidChars = '01890!@#$%^&*()_+-=[]{}|;:\'",.<>?/\\`~';
      
      fc.assert(
        fc.property(
          fc.stringOf(fc.constantFrom(...invalidChars.split('')), { minLength: 1, maxLength: 20 }),
          (invalidStr) => {
            return isValidBase32(invalidStr) === false;
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects strings that are only padding', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 10 }),
          (count) => {
            const paddingOnly = '='.repeat(count);
            return isValidBase32(paddingOnly) === false;
          }
        ),
        { numRuns: 100 }
      );
    });

    test('accepts valid Base32 strings', () => {
      // Generate valid Base32 strings
      const validChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
      
      fc.assert(
        fc.property(
          fc.stringOf(fc.constantFrom(...validChars.split('')), { minLength: 1, maxLength: 32 }),
          (validStr) => {
            return isValidBase32(validStr) === true;
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
