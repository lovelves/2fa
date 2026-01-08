/**
 * Main application entry point
 * 2FA Authenticator - Implements interaction features
 * 
 * Requirements: 2.4, 3.3, 5.1, 5.3, 6.1, 6.2, 6.3
 */

import { KeyManager } from './modules/keyManager.js';
import { generateCode } from './modules/totp.js';
import { CountdownTimer } from './modules/countdown.js';

// DOM Elements
const addKeyBtn = document.getElementById('add-key-btn');
const addModal = document.getElementById('add-modal');
const addKeyForm = document.getElementById('add-key-form');
const secretInput = document.getElementById('secret-input');
const nameInput = document.getElementById('name-input');
const secretError = document.getElementById('secret-error');
const cancelBtn = document.getElementById('cancel-btn');
const keyList = document.getElementById('key-list');
const emptyState = document.getElementById('empty-state');
const toast = document.getElementById('toast');
const modalOverlay = addModal?.querySelector('.modal-overlay');

// Current codes cache
const currentCodes = new Map();

/**
 * Show toast notification
 * @param {string} message - Message to display
 * @param {boolean} isError - Whether this is an error message
 */
function showToast(message, isError = false) {
  if (!toast) return;
  
  toast.textContent = message;
  toast.classList.remove('hidden', 'error');
  if (isError) {
    toast.classList.add('error');
  }
  
  // Auto-hide after 2 seconds
  setTimeout(() => {
    toast.classList.add('hidden');
  }, 2000);
}

/**
 * Create countdown ring SVG
 * @param {number} remainingSeconds - Seconds remaining (0-30)
 * @returns {string} SVG HTML string
 */
function createCountdownRing(remainingSeconds) {
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const progress = (remainingSeconds / 30) * circumference;
  
  return `
    <svg width="48" height="48" viewBox="0 0 48 48">
      <circle class="bg" cx="24" cy="24" r="${radius}"></circle>
      <circle class="progress" cx="24" cy="24" r="${radius}" 
        stroke-dasharray="${circumference}" 
        stroke-dashoffset="${circumference - progress}">
      </circle>
    </svg>
  `;
}

/**
 * Render a single key entry
 * @param {Object} key - Key entry object
 * @param {number} remainingSeconds - Seconds remaining
 * @returns {string} HTML string
 */
function renderKeyEntry(key, remainingSeconds) {
  const code = currentCodes.get(key.id) || generateCode(key.secret);
  currentCodes.set(key.id, code);
  
  return `
    <div class="key-entry" data-key-id="${key.id}">
      <div class="key-info">
        <div class="key-name">${escapeHtml(key.name)}</div>
        <div class="key-code" data-code="${code}" title="点击复制">${formatCode(code)}</div>
      </div>
      <div class="countdown-container">
        <div class="countdown-ring">
          ${createCountdownRing(remainingSeconds)}
        </div>
        <span class="countdown-text">${remainingSeconds}s</span>
      </div>
      <button class="btn btn-danger delete-btn" data-key-id="${key.id}">删除</button>
    </div>
  `;
}

/**
 * Format code with space in middle for readability
 * @param {string} code - 6-digit code
 * @returns {string} Formatted code
 */
function formatCode(code) {
  return code.slice(0, 3) + ' ' + code.slice(3);
}

/**
 * Escape HTML to prevent XSS
 * @param {string} str - String to escape
 * @returns {string} Escaped string
 */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/**
 * Render the key list
 * @param {number} remainingSeconds - Seconds remaining
 */
function renderKeyList(remainingSeconds) {
  const keys = KeyManager.getAllKeys();
  
  if (keys.length === 0) {
    keyList.innerHTML = '';
    emptyState.classList.remove('hidden');
    return;
  }
  
  emptyState.classList.add('hidden');
  keyList.innerHTML = keys.map(key => renderKeyEntry(key, remainingSeconds)).join('');
}

/**
 * Update all verification codes (Requirement 2.4)
 */
function refreshAllCodes() {
  const keys = KeyManager.getAllKeys();
  keys.forEach(key => {
    const newCode = generateCode(key.secret);
    currentCodes.set(key.id, newCode);
  });
}

/**
 * Update countdown display for all entries
 * @param {number} remainingSeconds - Seconds remaining
 */
function updateCountdownDisplay(remainingSeconds) {
  const entries = keyList.querySelectorAll('.key-entry');
  entries.forEach(entry => {
    const countdownRing = entry.querySelector('.countdown-ring');
    const countdownText = entry.querySelector('.countdown-text');
    
    if (countdownRing) {
      countdownRing.innerHTML = createCountdownRing(remainingSeconds);
    }
    if (countdownText) {
      countdownText.textContent = `${remainingSeconds}s`;
    }
  });
}

/**
 * Update code display for all entries
 */
function updateCodeDisplay() {
  const entries = keyList.querySelectorAll('.key-entry');
  entries.forEach(entry => {
    const keyId = entry.dataset.keyId;
    const codeElement = entry.querySelector('.key-code');
    const code = currentCodes.get(keyId);
    
    if (codeElement && code) {
      codeElement.dataset.code = code;
      codeElement.textContent = formatCode(code);
    }
  });
}

/**
 * Copy code to clipboard (Requirements 6.1, 6.2, 6.3)
 * @param {string} code - Code to copy
 */
async function copyToClipboard(code) {
  try {
    await navigator.clipboard.writeText(code);
    showToast('验证码已复制');
  } catch (err) {
    // Fallback for older browsers or permission denied
    try {
      const textArea = document.createElement('textarea');
      textArea.value = code;
      textArea.style.position = 'fixed';
      textArea.style.left = '-9999px';
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      showToast('验证码已复制');
    } catch (fallbackErr) {
      showToast('复制失败，请手动复制', true);
    }
  }
}

/**
 * Delete a key (Requirements 5.1, 5.3)
 * @param {string} keyId - Key ID to delete
 */
function deleteKey(keyId) {
  const success = KeyManager.deleteKey(keyId);
  if (success) {
    currentCodes.delete(keyId);
    renderKeyList(CountdownTimer.getRemainingSeconds());
    showToast('密钥已删除');
  }
}

/**
 * Open add key modal
 */
function openAddModal() {
  addModal.classList.remove('hidden');
  secretInput.value = '';
  nameInput.value = '';
  secretError.textContent = '';
  secretInput.focus();
}

/**
 * Close add key modal
 */
function closeAddModal() {
  addModal.classList.add('hidden');
}

/**
 * Handle add key form submission
 * @param {Event} e - Form submit event
 */
function handleAddKey(e) {
  e.preventDefault();
  
  const secret = secretInput.value.trim();
  const name = nameInput.value.trim();
  
  const result = KeyManager.addKey(secret, name);
  
  if (result instanceof Error) {
    secretError.textContent = result.message;
    return;
  }
  
  // Generate code for new key
  const code = generateCode(result.secret);
  currentCodes.set(result.id, code);
  
  closeAddModal();
  renderKeyList(CountdownTimer.getRemainingSeconds());
  showToast('密钥添加成功');
}

/**
 * Handle click events on key list (event delegation)
 * @param {Event} e - Click event
 */
function handleKeyListClick(e) {
  const target = e.target;
  
  // Handle code click for copy (Requirement 6.1)
  if (target.classList.contains('key-code')) {
    const code = target.dataset.code;
    if (code) {
      copyToClipboard(code);
    }
    return;
  }
  
  // Handle delete button click (Requirement 5.1)
  if (target.classList.contains('delete-btn')) {
    const keyId = target.dataset.keyId;
    if (keyId) {
      deleteKey(keyId);
    }
    return;
  }
}

/**
 * Initialize the application
 */
function init() {
  // Load saved keys from storage
  KeyManager.loadKeys();
  
  // Initial render
  const initialSeconds = CountdownTimer.getRemainingSeconds();
  refreshAllCodes();
  renderKeyList(initialSeconds);
  
  // Start countdown timer (Requirements 2.4, 3.3)
  CountdownTimer.start(
    // onTick - update countdown display every second
    (remainingSeconds) => {
      updateCountdownDisplay(remainingSeconds);
    },
    // onExpire - refresh all codes when timer expires
    () => {
      refreshAllCodes();
      updateCodeDisplay();
    }
  );
  
  // Event listeners
  if (addKeyBtn) {
    addKeyBtn.addEventListener('click', openAddModal);
  }
  
  if (cancelBtn) {
    cancelBtn.addEventListener('click', closeAddModal);
  }
  
  if (modalOverlay) {
    modalOverlay.addEventListener('click', closeAddModal);
  }
  
  if (addKeyForm) {
    addKeyForm.addEventListener('submit', handleAddKey);
  }
  
  if (keyList) {
    keyList.addEventListener('click', handleKeyListClick);
  }
  
  // Close modal on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !addModal.classList.contains('hidden')) {
      closeAddModal();
    }
  });
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

// Export for testing
export { 
  showToast, 
  copyToClipboard, 
  deleteKey, 
  refreshAllCodes, 
  renderKeyList,
  formatCode,
  escapeHtml
};
