// Countdown Timer module
// Manages verification code refresh countdown

const TIME_STEP = 30; // 30 seconds, matching TOTP time step

// Internal state
let intervalId = null;
let tickCallback = null;
let expireCallback = null;

/**
 * Calculate remaining seconds until next TOTP refresh
 * @param {number} [timestamp] - Unix timestamp in milliseconds (defaults to current time)
 * @returns {number} - Seconds remaining (0-30)
 */
function calculateRemainingSeconds(timestamp) {
  const time = timestamp !== undefined ? timestamp : Date.now();
  const seconds = Math.floor(time / 1000);
  return TIME_STEP - (seconds % TIME_STEP);
}

export const CountdownTimer = {
  /**
   * Start the countdown timer
   * @param {function} onTick - Callback called every second with remaining seconds
   * @param {function} onExpire - Callback called when countdown reaches zero and resets
   */
  start(onTick, onExpire) {
    // Stop any existing timer
    this.stop();
    
    tickCallback = onTick;
    expireCallback = onExpire;
    
    // Get initial remaining seconds
    let lastRemainingSeconds = calculateRemainingSeconds();
    
    // Call onTick immediately with current remaining seconds
    if (tickCallback) {
      tickCallback(lastRemainingSeconds);
    }
    
    // Start interval to update every second
    intervalId = setInterval(() => {
      const currentRemainingSeconds = calculateRemainingSeconds();
      
      // Check if we've crossed a time step boundary (countdown expired)
      // This happens when remaining seconds jumps from low (1-2) to high (29-30)
      if (currentRemainingSeconds > lastRemainingSeconds && lastRemainingSeconds <= 2) {
        // Time step boundary crossed - trigger expire callback
        if (expireCallback) {
          expireCallback();
        }
      }
      
      lastRemainingSeconds = currentRemainingSeconds;
      
      // Call tick callback with current remaining seconds
      if (tickCallback) {
        tickCallback(currentRemainingSeconds);
      }
    }, 1000);
  },
  
  /**
   * Stop the countdown timer
   */
  stop() {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
    tickCallback = null;
    expireCallback = null;
  },
  
  /**
   * Get current remaining seconds until next code refresh
   * @returns {number} - Seconds remaining (0-30)
   */
  getRemainingSeconds() {
    return calculateRemainingSeconds();
  }
};

// Export for testing
export { calculateRemainingSeconds, TIME_STEP };
