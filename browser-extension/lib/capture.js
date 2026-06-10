/**
 * Sober Copilot — Precision Capture Engine
 *
 * Provides accurate capture of:
 *   - Viewport / element screenshots
 *   - Console logs (all levels)
 *   - Error stacks (uncaught + caught)
 *   - DOM element data (attributes, computed styles, bounding rects)
 *   - Canvas/Image pixel data
 *   - Tensor shape inspection (for ML frameworks in-page)
 *
 * All captures are structured and tagged for seamless context injection
 * into the AI's conversation context.
 */

const CaptureEngine = {

  /**
   * Capture the current viewport as a data URL.
   * Uses chrome.tabs.captureVisibleTab for the active tab.
   *
   * @returns {Promise<string>} Base64 data URL of the screenshot
   */
  async captureScreenshot() {
    return new Promise((resolve, reject) => {
      chrome.tabs.captureVisibleTab(null, { format: 'png', quality: 90 }, (dataUrl) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve(dataUrl);
        }
      });
    });
  },

  /**
   * Capture all console logs from the active tab's content script context.
   * Requires the content script to have set up console interceptors.
   *
   * @returns {Promise<Array>} Array of { level, message, timestamp, source } objects
   */
  async captureConsoleLogs() {
    return new Promise((resolve, reject) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs[0]) return reject(new Error('No active tab'));

        chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_CONSOLE_LOGS' }, (response) => {
          if (chrome.runtime.lastError) {
            // Content script may not be injected yet — inject and retry
            chrome.scripting.executeScript({
              target: { tabId: tabs[0].id },
              func: () => window.__SOBER_CONSOLE_LOGS__ || []
            }, (results) => {
              if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message));
              } else {
                resolve(results?.[0]?.result || []);
              }
            });
          } else {
            resolve(response?.logs || []);
          }
        });
      });
    });
  },

  /**
   * Capture all JavaScript errors from the active tab.
   *
   * @returns {Promise<Array>} Array of { message, source, line, col, stack, timestamp }
   */
  async captureErrors() {
    return new Promise((resolve, reject) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs[0]) return reject(new Error('No active tab'));

        chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_ERRORS' }, (response) => {
          if (chrome.runtime.lastError) {
            chrome.scripting.executeScript({
              target: { tabId: tabs[0].id },
              func: () => window.__SOBER_ERRORS__ || []
            }, (results) => {
              if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message));
              } else {
                resolve(results?.[0]?.result || []);
              }
            });
          } else {
            resolve(response?.errors || []);
          }
        });
      });
    });
  },

  /**
   * Enter element inspection mode on the active tab.
   * Highlights elements on hover and captures data on click.
   *
   * @returns {Promise<object>} Element data: { tagName, id, className, attributes,
   *                                           boundingRect, computedStyles, innerText }
   */
  async inspectElement() {
    return new Promise((resolve, reject) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs[0]) return reject(new Error('No active tab'));

        chrome.tabs.sendMessage(tabs[0].id, { type: 'START_INSPECT' }, (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            // The content script will send back the element data via a separate message
            // We set up a one-time listener here
            const listener = (msg) => {
              if (msg.type === 'INSPECT_RESULT') {
                chrome.runtime.onMessage.removeListener(listener);
                resolve(msg.data);
              }
            };
            chrome.runtime.onMessage.addListener(listener);

            // Timeout after 30s
            setTimeout(() => {
              chrome.runtime.onMessage.removeListener(listener);
              reject(new Error('Inspection timed out (30s)'));
            }, 30000);
          }
        });
      });
    });
  },

  /**
   * Capture pixel data from a canvas or img element at specific coordinates.
   *
   * @param {string} selector - CSS selector for the target element
   * @param {{x: number, y: number, width: number, height: number}} [region]
   * @returns {Promise<object>} Pixel data array and metadata
   */
  async capturePixelData(selector, region = null) {
    return new Promise((resolve, reject) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs[0]) return reject(new Error('No active tab'));

        chrome.tabs.sendMessage(tabs[0].id, {
          type: 'CAPTURE_PIXELS',
          selector,
          region
        }, (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            resolve(response);
          }
        });
      });
    });
  },

  /**
   * Attempt to detect and capture tensor/array shapes from in-page ML frameworks.
   * Supports: TensorFlow.js, ONNX.js, custom ndarray patterns.
   *
   * @returns {Promise<Array>} Array of { name, shape, dtype, source } objects
   */
  async captureTensorShapes() {
    return new Promise((resolve, reject) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs[0]) return reject(new Error('No active tab'));

        chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_TENSOR_SHAPES' }, (response) => {
          if (chrome.runtime.lastError) {
            resolve([]); // Not a page with tensors — not an error
          } else {
            resolve(response?.tensors || []);
          }
        });
      });
    });
  }
};

// Expose globally
if (typeof window !== 'undefined') {
  window.CaptureEngine = CaptureEngine;
}
if (typeof globalThis !== 'undefined') {
  globalThis.CaptureEngine = CaptureEngine;
}
