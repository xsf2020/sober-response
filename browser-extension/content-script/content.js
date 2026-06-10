/**
 * Prompt Manager — Content Script
 *
 * Injected into LLM web pages. Responsibilities:
 *   1. Receive INJECT_PROMPT from popup, fill it into the chat input
 *   2. Show a floating indicator when prompt is injected
 *   3. Monitor for deactivation command
 */

(() => {
  'use strict';

  let isActive = false;
  let floatEl = null;

  /* ================================================================
     Input Field Discovery
     ================================================================ */

  const INPUT_SELECTORS = [
    '[contenteditable="true"]',
    '[contenteditable="plaintext-only"]',
    '[role="textbox"]',
    'textarea',
    '[class*="chat-input"]',
    '[class*="message-input"]',
    '[class*="prompt-input"]',
    '[id*="chat-input"]',
    '[id*="prompt"]',
    'input[type="text"]:not([type="search"])',
    '#prompt-textarea',
    '[data-testid="chat-input"]',
  ];

  function findInputField() {
    for (const sel of INPUT_SELECTORS) {
      try {
        const el = document.querySelector(sel);
        if (el && isVisible(el) && isEditable(el)) {
          return el;
        }
      } catch { /* selector invalid */ }
    }
    return null;
  }

  function isVisible(el) {
    if (!el.offsetParent && el.tagName !== 'BODY') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function isEditable(el) {
    if (el.isContentEditable) return true;
    if (el.tagName === 'TEXTAREA' && !el.disabled && !el.readOnly) return true;
    if (el.tagName === 'INPUT' && !el.disabled && !el.readOnly) return true;
    if (el.getAttribute('role') === 'textbox') return true;
    return false;
  }

  /* ================================================================
     Prompt Injection
     ================================================================ */

  function injectPrompt(text) {
    const input = findInputField();
    if (!input) return { success: false, reason: 'No editable input found on this page' };

    try {
      input.focus();

      if (input.isContentEditable || input.getAttribute('role') === 'textbox') {
        // ContentEditable div — set innerText
        input.innerText = text;
        // Trigger input event so the framework (React/Vue) picks up the change
        input.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
        // Move cursor to end
        const range = document.createRange();
        range.selectNodeContents(input);
        range.collapse(false);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      } else {
        // Textarea / input
        input.value = text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }

      isActive = true;
      showFloatingIndicator();
      startConversationMonitor();

      return { success: true };
    } catch (err) {
      return { success: false, reason: err.message };
    }
  }

  /* ================================================================
     Floating Indicator
     ================================================================ */

  function showFloatingIndicator() {
    if (floatEl) return;
    floatEl = document.createElement('div');
    floatEl.id = '__prompt_manager_indicator__';
    floatEl.innerHTML = '⚡已注入';
    floatEl.title = 'Prompt Manager — 提示词已注入\n点击此标签可清除状态';
    floatEl.style.cssText = `
      position: fixed;
      bottom: 16px;
      right: 16px;
      z-index: 999999;
      background: #0a0a0c;
      color: #58a6ff;
      border: 1px solid #58a6ff;
      border-radius: 6px;
      padding: 6px 12px;
      font-family: 'JetBrains Mono', 'Consolas', monospace;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      opacity: 0.85;
      transition: opacity 0.2s;
      user-select: none;
      letter-spacing: 0.5px;
    `;
    floatEl.addEventListener('mouseenter', () => { floatEl.style.opacity = '1'; });
    floatEl.addEventListener('mouseleave', () => { floatEl.style.opacity = '0.85'; });
    floatEl.addEventListener('click', () => {
      deactivate();
    });
    document.body.appendChild(floatEl);
  }

  function hideFloatingIndicator() {
    if (floatEl) {
      floatEl.remove();
      floatEl = null;
    }
  }

  /* ================================================================
     Deactivation Monitor
     ================================================================ */

  let monitorInterval = null;

  function startConversationMonitor() {
    if (monitorInterval) return;
    monitorInterval = setInterval(() => {
      checkForDeactivation();
    }, 2000);
  }

  function checkForDeactivation() {
    // Look for deactivation phrases in user's last message
    const userMessageSelectors = [
      '[data-message-author-role="user"]',
      '[class*="human"]',
      '[class*="user-message"]',
      '[class*="message--user"]',
      '.whitespace-pre-wrap',
    ];

    for (const sel of userMessageSelectors) {
      try {
        const messages = document.querySelectorAll(sel);
        if (messages.length > 0) {
          const last = messages[messages.length - 1];
          const text = last.textContent || last.innerText || '';
          if (/退出克制(回答|模式)|关闭sober|恢复正常模式|退出注入|清除提示词/i.test(text)) {
            deactivate();
            return;
          }
        }
      } catch { /* skip */ }
    }
  }

  function deactivate() {
    isActive = false;
    hideFloatingIndicator();
    if (monitorInterval) {
      clearInterval(monitorInterval);
      monitorInterval = null;
    }
    // Notify popup
    chrome.runtime.sendMessage({ type: 'MODE_DEACTIVATED' }).catch(() => {});
  }

  /* ================================================================
     Message Handler
     ================================================================ */

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'INJECT_PROMPT') {
      const result = injectPrompt(msg.prompt);
      sendResponse(result);
    }
    if (msg.type === 'CHECK_STATUS') {
      sendResponse({ active: isActive });
    }
    return true; // keep channel open for async
  });

  /* ================================================================
     Keyboard: Ctrl+Shift+K opens popup
     ================================================================ */
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'K') {
      chrome.runtime.sendMessage({ type: 'TOGGLE_TERMINAL' }).catch(() => {});
    }
  });

  console.log('[Prompt Manager] Content script ready. Site:', document.location.hostname);
})();
