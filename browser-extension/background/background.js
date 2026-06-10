/**
 * Prompt Manager — Background Service Worker
 * Minimal: message relay between popup and content scripts.
 */

'use strict';

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Keyboard shortcut → open popup
  if (msg.type === 'TOGGLE_TERMINAL') {
    chrome.action.openPopup();
  }
});

chrome.runtime.onInstalled.addListener(() => {
  console.log('[Prompt Manager] Installed. Ctrl+Shift+K to open.');
});
