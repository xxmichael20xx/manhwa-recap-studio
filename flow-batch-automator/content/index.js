/**
 * Content script ES6 entry point & message router.
 * Connects background service worker commands to the Upload Engine and Prompt Runner.
 */

import { MSG } from '../shared/constants.js';
import { extractProjectIdFromUrl } from '../shared/selectors.js';
import { uploadLocalFileToFlow } from './upload-engine.js';
import { runPromptItem } from './prompt-runner.js';
import { getPromptEditor } from './dom-helpers.js';

if (!window.__fbaContentRouterAttached) {
  window.__fbaContentRouterAttached = true;

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) return false;

    if (message.type === MSG.CS_PING) {
      sendResponse({
        ok: true,
        url: window.location.href,
        projectId: extractProjectIdFromUrl(window.location.href),
        composerReady: Boolean(getPromptEditor())
      });
      return false;
    }

    if (message.type === MSG.CS_GET_PROJECT_INFO) {
      sendResponse({
        ok: true,
        url: window.location.href,
        projectId: extractProjectIdFromUrl(window.location.href),
        title: document.title || 'Google Flow',
        composerReady: Boolean(getPromptEditor())
      });
      return false;
    }

    if (message.type === MSG.CS_UPLOAD_FILE) {
      uploadLocalFileToFlow(message.payload || {})
        .then((result) => sendResponse(result))
        .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
      return true;
    }

    if (message.type === MSG.CS_RUN_PROMPT) {
      runPromptItem(message.payload || {})
        .then((result) => sendResponse(result))
        .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
      return true;
    }

    return false;
  });
}
