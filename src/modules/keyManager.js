/**
 * Key Manager module
 * Manages CRUD operations for TOTP secret keys
 * 
 * Requirements: 1.2, 1.3, 1.4, 1.5, 4.4, 5.1
 */

import { LocalStorageService } from './storage.js';
import { isValidBase32 } from './base32.js';

const STORAGE_KEY = '2fa_keys';
const STORAGE_VERSION = 1;

/**
 * Generate a UUID v4
 * @returns {string} UUID string
 */
function generateUUID() {
  // Use crypto.randomUUID if available, otherwise fallback
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  
  // Fallback implementation
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * @typedef {Object} KeyEntry
 * @property {string} id - Unique identifier (UUID)
 * @property {string} secret - Base32 encoded secret key
 * @property {string} name - Account name
 * @property {number} createdAt - Creation timestamp (milliseconds)
 */

/**
 * KeyManager - manages TOTP secret keys
 */
export const KeyManager = {
  /** @type {KeyEntry[]} */
  _keys: [],

  /**
   * Add a new key
   * @param {string} secret - Base32 encoded secret key
   * @param {string} [name] - Optional account name
   * @returns {KeyEntry|Error} New KeyEntry or Error if invalid
   */
  addKey(secret, name) {
    // Validate secret is not empty
    if (!secret || typeof secret !== 'string') {
      return new Error('请输入密钥');
    }

    // Trim and normalize the secret
    const normalizedSecret = secret.trim().toUpperCase().replace(/\s+/g, '');

    // Validate Base32 format (Requirement 1.3)
    if (!isValidBase32(normalizedSecret)) {
      return new Error('密钥格式无效，请检查是否为Base32编码');
    }

    // Create new key entry
    const keyEntry = {
      id: generateUUID(),
      secret: normalizedSecret,
      name: name && name.trim() ? name.trim() : '未命名账户', // Requirement 1.5
      createdAt: Date.now()
    };

    // Add to keys array
    this._keys.push(keyEntry);

    // Persist to storage (Requirement 1.2, 4.4)
    this.saveKeys();

    return keyEntry;
  },

  /**
   * Delete a key by ID
   * @param {string} id - Key ID to delete
   * @returns {boolean} True if deleted, false if not found
   */
  deleteKey(id) {
    const initialLength = this._keys.length;
    this._keys = this._keys.filter(key => key.id !== id);

    if (this._keys.length < initialLength) {
      // Key was found and removed, persist changes (Requirement 5.1)
      this.saveKeys();
      return true;
    }

    return false;
  },

  /**
   * Get all keys
   * @returns {KeyEntry[]} Array of all key entries
   */
  getAllKeys() {
    return [...this._keys]; // Return a copy to prevent external mutation
  },

  /**
   * Load keys from LocalStorage
   * Handles corrupted data gracefully (Requirement 7.3)
   */
  loadKeys() {
    const data = LocalStorageService.load(STORAGE_KEY);

    if (!data) {
      this._keys = [];
      return;
    }

    // Validate data structure
    if (typeof data === 'object' && Array.isArray(data.keys)) {
      // Filter out any invalid entries
      this._keys = data.keys.filter(key => 
        key &&
        typeof key.id === 'string' &&
        typeof key.secret === 'string' &&
        typeof key.name === 'string' &&
        typeof key.createdAt === 'number'
      );
    } else {
      // Invalid data structure, start fresh
      this._keys = [];
    }
  },

  /**
   * Save keys to LocalStorage
   */
  saveKeys() {
    const data = {
      keys: this._keys,
      version: STORAGE_VERSION
    };
    LocalStorageService.save(STORAGE_KEY, data);
  },

  /**
   * Clear all keys (useful for testing)
   */
  _clearKeys() {
    this._keys = [];
    LocalStorageService.remove(STORAGE_KEY);
  }
};
