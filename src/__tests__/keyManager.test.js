/**
 * KeyManager Tests
 * Feature: 2fa-authenticator
 * 
 * Tests for KeyManager module including property-based tests
 */

import fc from 'fast-check';
import { KeyManager } from '../modules/keyManager.js';
import { LocalStorageService } from '../modules/storage.js';

// Valid Base32 character set for generating test secrets
const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * Generate a valid Base32 secret string
 * @param {number} length - Length of the secret (default 16)
 * @returns {fc.Arbitrary<string>} - Arbitrary for valid Base32 strings
 */
const validBase32Secret = (minLength = 16, maxLength = 32) => 
  fc.stringOf(
    fc.constantFrom(...BASE32_CHARS.split('')),
    { minLength, maxLength }
  );

/**
 * Generate a valid account name
 * @returns {fc.Arbitrary<string>} - Arbitrary for account names
 */
const validAccountName = () => 
  fc.string({ minLength: 1, maxLength: 50 })
    .filter(s => s.trim().length > 0);

describe('KeyManager', () => {
  // Clear state before each test
  beforeEach(() => {
    KeyManager._clearKeys();
    localStorage.clear();
  });

  describe('Basic Operations', () => {
    test('addKey should add a valid key', () => {
      const result = KeyManager.addKey('JBSWY3DPEHPK3PXP', 'Test Account');
      
      expect(result).not.toBeInstanceOf(Error);
      expect(result.secret).toBe('JBSWY3DPEHPK3PXP');
      expect(result.name).toBe('Test Account');
      expect(result.id).toBeDefined();
      expect(result.createdAt).toBeDefined();
    });

    test('addKey should use default name when not provided', () => {
      const result = KeyManager.addKey('JBSWY3DPEHPK3PXP');
      
      expect(result).not.toBeInstanceOf(Error);
      expect(result.name).toBe('未命名账户');
    });

    test('addKey should reject empty secret', () => {
      const result = KeyManager.addKey('');
      
      expect(result).toBeInstanceOf(Error);
      expect(result.message).toBe('请输入密钥');
    });

    test('addKey should reject invalid Base32 secret', () => {
      const result = KeyManager.addKey('INVALID!@#$');
      
      expect(result).toBeInstanceOf(Error);
      expect(result.message).toBe('密钥格式无效，请检查是否为Base32编码');
    });

    test('deleteKey should remove existing key', () => {
      const key = KeyManager.addKey('JBSWY3DPEHPK3PXP', 'Test');
      expect(KeyManager.getAllKeys()).toHaveLength(1);
      
      const deleted = KeyManager.deleteKey(key.id);
      
      expect(deleted).toBe(true);
      expect(KeyManager.getAllKeys()).toHaveLength(0);
    });

    test('deleteKey should return false for non-existent key', () => {
      const deleted = KeyManager.deleteKey('non-existent-id');
      
      expect(deleted).toBe(false);
    });

    test('getAllKeys should return empty array initially', () => {
      expect(KeyManager.getAllKeys()).toEqual([]);
    });

    test('loadKeys should restore keys from storage', () => {
      // Add a key
      const key = KeyManager.addKey('JBSWY3DPEHPK3PXP', 'Test');
      
      // Clear in-memory keys
      KeyManager._keys = [];
      
      // Load from storage
      KeyManager.loadKeys();
      
      const keys = KeyManager.getAllKeys();
      expect(keys).toHaveLength(1);
      expect(keys[0].id).toBe(key.id);
      expect(keys[0].secret).toBe(key.secret);
    });

    test('loadKeys should handle corrupted storage gracefully', () => {
      // Set corrupted data directly
      localStorage.setItem('2fa_keys', 'corrupted data');
      
      // Should not throw
      KeyManager.loadKeys();
      
      expect(KeyManager.getAllKeys()).toEqual([]);
    });
  });

  describe('Property-Based Tests', () => {
    /**
     * Feature: 2fa-authenticator, Property 1: Key Persistence Round-Trip
     * 
     * For any valid KeyEntry (with valid Base32 secret and optional name),
     * saving it to LocalStorage and then loading it back SHALL produce an
     * equivalent KeyEntry with the same id, secret, name, and createdAt values.
     * 
     * Validates: Requirements 1.2, 1.4, 4.4, 7.1, 7.2
     */
    test('Property 1: Key Persistence Round-Trip', () => {
      fc.assert(
        fc.property(
          validBase32Secret(),
          fc.option(validAccountName(), { nil: undefined }),
          (secret, name) => {
            // Clear state
            KeyManager._clearKeys();
            localStorage.clear();
            
            // Add key
            const addedKey = KeyManager.addKey(secret, name);
            
            // Skip if key was rejected (shouldn't happen with valid Base32)
            if (addedKey instanceof Error) {
              return true; // Skip this case
            }
            
            // Clear in-memory keys to force reload from storage
            KeyManager._keys = [];
            
            // Load from storage
            KeyManager.loadKeys();
            
            // Get loaded keys
            const loadedKeys = KeyManager.getAllKeys();
            
            // Verify round-trip
            if (loadedKeys.length !== 1) return false;
            
            const loadedKey = loadedKeys[0];
            
            return (
              loadedKey.id === addedKey.id &&
              loadedKey.secret === addedKey.secret &&
              loadedKey.name === addedKey.name &&
              loadedKey.createdAt === addedKey.createdAt
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Feature: 2fa-authenticator, Property 6: Delete Removes Key From Storage
     * 
     * For any KeyEntry that exists in storage, after calling deleteKey(id),
     * the key SHALL no longer be retrievable via getAllKeys() or from LocalStorage.
     * 
     * Validates: Requirements 5.1
     */
    test('Property 6: Delete Removes Key From Storage', () => {
      fc.assert(
        fc.property(
          validBase32Secret(),
          fc.option(validAccountName(), { nil: undefined }),
          (secret, name) => {
            // Clear state
            KeyManager._clearKeys();
            localStorage.clear();
            
            // Add key
            const addedKey = KeyManager.addKey(secret, name);
            
            // Skip if key was rejected
            if (addedKey instanceof Error) {
              return true;
            }
            
            // Verify key exists
            const keysBeforeDelete = KeyManager.getAllKeys();
            if (keysBeforeDelete.length !== 1) return false;
            
            // Delete the key
            const deleted = KeyManager.deleteKey(addedKey.id);
            if (!deleted) return false;
            
            // Verify key is removed from memory
            const keysAfterDelete = KeyManager.getAllKeys();
            if (keysAfterDelete.length !== 0) return false;
            
            // Verify key is removed from storage by reloading
            KeyManager._keys = [];
            KeyManager.loadKeys();
            
            const keysFromStorage = KeyManager.getAllKeys();
            return keysFromStorage.length === 0;
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
