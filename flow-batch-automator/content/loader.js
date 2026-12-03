/**
 * Content script bootstrapper (classic script entry point for Manifest V3).
 * Dynamically imports the modular ES6 content script orchestrator.
 */
(async () => {
  if (window.__fbaContentBootstrapped) return;
  window.__fbaContentBootstrapped = true;

  try {
    const entryUrl = chrome.runtime.getURL('content/index.js');
    await import(entryUrl);
  } catch (err) {
    console.error('[Flow Batch Automator] Failed to load ES6 content module:', err);
  }
})();
