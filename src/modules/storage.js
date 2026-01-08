/**
 * LocalStorage Service module
 * Provides JSON serialization/deserialization for browser localStorage
 * 
 * Requirements: 7.1, 7.2
 */

export const LocalStorageService = {
  /**
   * Save data to localStorage with JSON serialization
   * @param {string} key - Storage key name
   * @param {*} data - Data to store (will be JSON serialized)
   */
  save(key, data) {
    try {
      const serialized = JSON.stringify(data);
      localStorage.setItem(key, serialized);
    } catch (error) {
      console.error('LocalStorageService.save error:', error);
      throw error;
    }
  },

  /**
   * Load data from localStorage with JSON deserialization
   * Handles corrupted data gracefully by returning null
   * @param {string} key - Storage key name
   * @returns {*} Deserialized data or null if not found/corrupted
   */
  load(key) {
    try {
      const serialized = localStorage.getItem(key);
      if (serialized === null) {
        return null;
      }
      return JSON.parse(serialized);
    } catch (error) {
      // Handle corrupted/malformed JSON gracefully (Requirement 7.3)
      console.error('LocalStorageService.load error:', error);
      return null;
    }
  },

  /**
   * Remove data from localStorage
   * @param {string} key - Storage key name
   */
  remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.error('LocalStorageService.remove error:', error);
      throw error;
    }
  }
};
