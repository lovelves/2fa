/**
 * Countdown Timer Tests
 * Feature: 2fa-authenticator
 * 
 * Tests for countdown timer functionality
 */

import fc from 'fast-check';
import { CountdownTimer, calculateRemainingSeconds, TIME_STEP } from '../modules/countdown.js';

// Helper to generate timestamps (reasonable range: year 2000 to 2100)
const timestampArbitrary = fc.integer({ 
  min: 946684800000,  // Jan 1, 2000
  max: 4102444800000  // Jan 1, 2100
});

describe('Countdown Timer', () => {
  describe('Unit Tests', () => {
    beforeEach(() => {
      // Stop any running timer before each test
      CountdownTimer.stop();
    });

    afterEach(() => {
      // Clean up after each test
      CountdownTimer.stop();
    });

    test('getRemainingSeconds returns value in valid range', () => {
      const remaining = CountdownTimer.getRemainingSeconds();
      expect(remaining).toBeGreaterThanOrEqual(1);
      expect(remaining).toBeLessThanOrEqual(30);
    });

    test('calculateRemainingSeconds returns 30 at start of time step', () => {
      expect(calculateRemainingSeconds(0)).toBe(30);
      expect(calculateRemainingSeconds(30000)).toBe(30);
      expect(calculateRemainingSeconds(60000)).toBe(30);
    });

    test('calculateRemainingSeconds returns correct mid-step values', () => {
      expect(calculateRemainingSeconds(15000)).toBe(15);
      expect(calculateRemainingSeconds(10000)).toBe(20);
      expect(calculateRemainingSeconds(25000)).toBe(5);
    });

    test('calculateRemainingSeconds returns 1 just before boundary', () => {
      expect(calculateRemainingSeconds(29000)).toBe(1);
      expect(calculateRemainingSeconds(59000)).toBe(1);
    });

    test('start calls onTick immediately with current remaining seconds', (done) => {
      let tickCalled = false;
      const onTick = (seconds) => {
        if (!tickCalled) {
          tickCalled = true;
          expect(seconds).toBeGreaterThanOrEqual(1);
          expect(seconds).toBeLessThanOrEqual(30);
          CountdownTimer.stop();
          done();
        }
      };
      
      CountdownTimer.start(onTick, () => {});
    });

    test('stop clears the interval', () => {
      let tickCount = 0;
      const onTick = () => { tickCount++; };
      
      CountdownTimer.start(onTick, () => {});
      const initialCount = tickCount;
      CountdownTimer.stop();
      
      // After stop, onTick should not be called again
      return new Promise((resolve) => {
        setTimeout(() => {
          expect(tickCount).toBe(initialCount);
          resolve();
        }, 100);
      });
    });

    test('start stops any existing timer before starting new one', () => {
      let tick1Count = 0;
      let tick2Count = 0;
      
      CountdownTimer.start(() => { tick1Count++; }, () => {});
      CountdownTimer.start(() => { tick2Count++; }, () => {});
      
      // First callback should have been called once (immediately)
      // Second callback should also have been called once (immediately)
      expect(tick1Count).toBe(1);
      expect(tick2Count).toBe(1);
      
      CountdownTimer.stop();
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
     * we show 30 for the next window (TIME_STEP - 0 = 30).
     */
    test('remaining seconds is always in range [1, 30] for any timestamp', () => {
      fc.assert(
        fc.property(
          timestampArbitrary,
          (timestamp) => {
            const remaining = calculateRemainingSeconds(timestamp);
            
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

    test('remaining seconds correctly reflects time within 30-second window', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 29 }),
          fc.integer({ min: 0, max: 1000000 }),
          (secondsIntoWindow, windowNumber) => {
            // Create a timestamp that is secondsIntoWindow seconds into a 30-second window
            const timestamp = (windowNumber * TIME_STEP + secondsIntoWindow) * 1000;
            const remaining = calculateRemainingSeconds(timestamp);
            
            // Expected remaining = 30 - secondsIntoWindow
            const expected = TIME_STEP - secondsIntoWindow;
            
            return remaining === expected;
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
