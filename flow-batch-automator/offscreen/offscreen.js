/**
 * Offscreen document helper for Manifest V3.
 * Creates temporary Object URLs from base64/binary payloads for chrome.downloads
 * since MV3 service workers do not expose URL.createObjectURL.
 */

import { MSG } from '../shared/constants.js';

function base64ToUint8Array(base64 = '') {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return false;
  if (message?.type !== MSG.OFFSCREEN_CREATE_BLOB_URL) return false;

  try {
    const bytes = base64ToUint8Array(message.base64 || '');
    const blob = new Blob([bytes], { type: message.mime || 'application/octet-stream' });
    const objectUrl = URL.createObjectURL(blob);
    // Automatically revoke after 15 minutes
    setTimeout(() => URL.revokeObjectURL(objectUrl), 15 * 60 * 1000);
    sendResponse({ ok: true, url: objectUrl });
  } catch (err) {
    sendResponse({ ok: false, error: err?.message || String(err) });
  }
  return false;
});
