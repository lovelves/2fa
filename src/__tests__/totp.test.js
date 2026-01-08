/**
 * TOTP Generator Tests
 * Feature: 2fa-authenticator
 * 
 * Tests for TOTP code generation functionality
 */

import fc from 'fast-check';
import { generateCode, getRemainingSeconds, TIME_STEP } from '../modules/totp.js';

// Helper to generate valid Base32 secrets
const validBase32Arbitrary = fc.stringOf(
  fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.split('')),
  { minLength: 16, maxLength: 32 }
);

// Helper to generate timestamps (reasonable range: year 2000 to 2100)
const timestampArbitrary = fc.integer({ 
  min: 946684800000,  // Jan 1, 2000
  max: 4102444800000  // Jan 1, 2100
});

describe('TOTP Generator', () => {
  describe('Unit Tests', () => {
    test('generates correct code for RFC 6238 test vector at time 59', () => {
      // Secret: "12345678901234567890" in Base32
      const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
      const code = generateCode(secret, 59 * 1000);
      expect(code).toBe('287082');
    });

    test('generates correct code for RFC 6238 test vector at time 1111111109', () => {
      const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
      const code = generateCode(secret, 1111111109 * 1000);
      expect(code).toBe('081804');
    });

    test('generates correct code for RFC 6238 test vector at time 1234567890', () => {
      const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
      const code = generateCode(secret, 1234567890 * 1000);
      expect(code).toBe('005924');
    });

    test('generates correct code for RFC 6238 test vector at time 2000000000', () => {
      const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
      const code = generateCode(secret, 2000000000 * 1000);
      expect(code).toBe('279037');
    });


    test('pads codes with leading zeros', () => {
      // Find a secret/time combination that produces a code starting with 0
      const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
      const code = generateCode(secret, 1111111109 * 1000);
      expect(code).toBe('081804');
      expect(code.length).toBe(6);
    });

    test('throws error for invalid secret', () => {
      expect(() => generateCode('INVALID!SECRET', 1000)).toThrow();
    });

    test('throws error for empty secret', () => {
      expect(() => generateCode('', 1000)).toThrow();
    });
  });

  describe('getRemainingSeconds', () => {
    test('returns 30 at the start of a time step', () => {
      expect(getRemainingSeconds(0)).toBe(30);
      expect(getRemainingSeconds(30000)).toBe(30);
      expect(getRemainingSeconds(60000)).toBe(30);
    });

    test('returns correct remaining seconds mid-step', () => {
      expect(getRemainingSeconds(15000)).toBe(15);
      expect(getRemainingSeconds(10000)).toBe(20);
      expect(getRemainingSeconds(25000)).toBe(5);
    });

    test('returns 1 just before step boundary', () => {
      expect(getRemainingSeconds(29000)).toBe(1);
      expect(getRemainingSeconds(59000)).toBe(1);
    });
  });


  describe('Property 2: TOTP Generates 6-Digit Codes', () => {
    /**
     * Feature: 2fa-authenticator, Property 2: TOTP Generates 6-Digit Codes
     * Validates: Requirements 2.1
     * 
     * For any valid Base32-encoded secret key and any timestamp, the TOTP_Generator
     * SHALL produce a string that:
     * - Contains exactly 6 characters
     * - All characters are digits (0-9)
     */
    test('generates 6-digit codes for any valid secret and timestamp', () => {
      fc.assert(
        fc.property(
          validBase32Arbitrary,
          timestampArbitrary,
          (secret, timestamp) => {
            const code = generateCode(secret, timestamp);
            
            // Must be exactly 6 characters
            if (code.length !== 6) return false;
            
            // All characters must be digits
            if (!/^\d{6}$/.test(code)) return false;
            
            return true;
          }
        ),
        { numRuns: 100 }
      );
    });
  });


  describe('Property 3: TOTP Same Code Within Time Window', () => {
    /**
     * Feature: 2fa-authenticator, Property 3: TOTP Same Code Within Time Window
     * Validates: Requirements 2.3
     * 
     * For any valid secret key and any two timestamps T1 and T2 where
     * floor(T1/30) == floor(T2/30), the TOTP_Generator SHALL produce
     * identical verification codes.
     */
    test('generates same code for timestamps within same 30-second window', () => {
      fc.assert(
        fc.property(
          validBase32Arbitrary,
          timestampArbitrary,
          fc.integer({ min: 0, max: 29 }),
          fc.integer({ min: 0, max: 29 }),
          (secret, baseTimestamp, offset1, offset2) => {
            // Align to start of a 30-second window
            const windowStart = Math.floor(baseTimestamp / 1000 / TIME_STEP) * TIME_STEP * 1000;
            
            // Create two timestamps within the same window
            const t1 = windowStart + offset1 * 1000;
            const t2 = windowStart + offset2 * 1000;
            
            const code1 = generateCode(secret, t1);
            const code2 = generateCode(secret, t2);
            
            return code1 === code2;
          }
        ),
        { numRuns: 100 }
      );
    });
  });


  describe('Property 4: TOTP Different Codes Across Time Windows', () => {
    /**
     * Feature: 2fa-authenticator, Property 4: TOTP Different Codes Across Time Windows
     * Validates: Requirements 2.4
     * 
     * For any valid secret key and any two timestamps T1 and T2 where
     * floor(T1/30) != floor(T2/30), the TOTP_Generator SHALL produce
     * different verification codes with high probability (>99.99% for random secrets).
     * 
     * Note: Due to the nature of TOTP (6-digit codes), there's a 1/1,000,000 chance
     * of collision. We test that codes are different for adjacent windows, which
     * should virtually always produce different codes for random secrets.
     */
    test('generates different codes for timestamps in different 30-second windows', () => {
      fc.assert(
        fc.property(
          validBase32Arbitrary,
          timestampArbitrary,
          fc.integer({ min: 1, max: 100 }),
          (secret, baseTimestamp, windowOffset) => {
            // Get timestamp in one window
            const t1 = baseTimestamp;
            
            // Get timestamp in a different window (offset by windowOffset * 30 seconds)
            const t2 = baseTimestamp + windowOffset * TIME_STEP * 1000;
            
            // Verify they're in different windows
            const window1 = Math.floor(t1 / 1000 / TIME_STEP);
            const window2 = Math.floor(t2 / 1000 / TIME_STEP);
            
            if (window1 === window2) return true; // Skip if same window
            
            const code1 = generateCode(secret, t1);
            const code2 = generateCode(secret, t2);
            
            // Codes should be different (with very high probability)
            return code1 !== code2;
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 5: Countdown Timer Range Invariant', () => {
    /**
     * Feature: 2fa-authenticator, Property 5: Countdown Timer Range Invariant
     * Validates: Requirements 3.1
     * 
     * For any point in time, the Countdown_Timer's remaining seconds value
     * SHALL be an integer in the range [1, 30].
     * 
     * Note: The range is [1, 30] because at the exact boundary (0 seconds remaining),
     * we immediately show 30 for the next window.
     */
    test('remaining seconds is always in range [1, 30]', () => {
      fc.assert(
        fc.property(
          timestampArbitrary,
          (timestamp) => {
            const remaining = getRemainingSeconds(timestamp);
            
            // Must be an integer
            if (!Number.isInteger(remaining)) return false;
            
            // Must be in range [1, 30]
            if (remaining < 1 || remaining > 30) return false;
            
            return true;
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
