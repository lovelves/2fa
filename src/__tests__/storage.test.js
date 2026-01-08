/**
 * LocalStorage Service Tests
 * Feature: 2fa-authenticator
 * 
 * Tests for LocalStorageService module including property-based tests
 */

import fc from 'fast-check';
import { LocalStorageService } from '../modules/storage.js';

describe('LocalStorageService', () => {
  // Clear localStorage before each test
  beforeEach(() => {
    localStorage.clear();
  });

  describe('Basic Operations', () => {
    test('save and load should work with simple data', () => {
      const testData = { name: 'test', value: 123 };
      LocalStorageService.save('testKey', testData);
      const loaded = LocalStorageService.load('testKey');
      expect(loaded).toEqual(testData);
    });

    test('load should return null for non-existent key', () => {
      const result = LocalStorageService.load('nonExistentKey');
      expect(result).toBeNull();
    });

    test('remove should delete data from storage', () => {
      LocalStorageService.save('testKey', { data: 'test' });
      LocalStorageService.remove('testKey');
      const result = LocalStorageService.load('testKey');
      expect(result).toBeNull();
    });

    test('save should handle arrays', () => {
      const testArray = [1, 2, 3, 'test', { nested: true }];
      LocalStorageService.save('arrayKey', testArray);
      const loaded = LocalStorageService.load('arrayKey');
      expect(loaded).toEqual(testArray);
    });

    test('save should handle primitive values', () => {
      LocalStorageService.save('stringKey', 'hello');
      LocalStorageService.save('numberKey', 42);
      LocalStorageService.save('boolKey', true);
      LocalStorageService.save('nullKey', null);

      expect(LocalStorageService.load('stringKey')).toBe('hello');
      expect(LocalStorageService.load('numberKey')).toBe(42);
      expect(LocalStorageService.load('boolKey')).toBe(true);
      expect(LocalStorageService.load('nullKey')).toBeNull();
    });
  });

  describe('Property-Based Tests', () => {
    /**
     * Feature: 2fa-authenticator, Property 8: Corrupted Data Graceful Handling
     * 
     * For any corrupted or malformed JSON data in LocalStorage, 
     * the system SHALL not throw an exception and SHALL return null.
     * 
     * Validates: Requirements 7.3
     */
    test('Property 8: Corrupted Data Graceful Handling', () => {
      fc.assert(
        fc.property(
          // Generate random corrupted/malformed strings that are not valid JSON
          fc.oneof(
            // Random strings that aren't valid JSON
            fc.string().filter(s => {
              try {
                JSON.parse(s);
                return false; // Valid JSON, skip
              } catch {
                return true; // Invalid JSON, use it
              }
            }),
            // Truncated JSON
            fc.constant('{incomplete'),
            fc.constant('[1, 2,'),
            fc.constant('{"key": "value"'),
            // Invalid JSON syntax
            fc.constant('{key: value}'),
            fc.constant("{'single': 'quotes'}"),
            fc.constant('undefined'),
            fc.constant('NaN')
          ),
          (corruptedData) => {
            // Directly set corrupted data in localStorage
            localStorage.setItem('corruptedKey', corruptedData);
            
            // Load should not throw and should return null
            let result;
            let didThrow = false;
            try {
              result = LocalStorageService.load('corruptedKey');
            } catch (error) {
              didThrow = true;
            }
            
            // Clean up
            localStorage.removeItem('corruptedKey');
            
            // Verify: no exception thrown and returns null
            return !didThrow && result === null;
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
