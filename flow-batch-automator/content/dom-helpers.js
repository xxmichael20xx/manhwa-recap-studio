/**
 * DOM utilities, overlay management, upload veil, and background bridge helpers
 * for Google Flow content scripts.
 */

import { MSG } from '../shared/constants.js';
import { SELECTORS } from '../shared/selectors.js';

const VEIL_STYLE_ID = 'fba-upload-veil-style';

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function normalizeText(str = '') {
  return String(str || '').replace(/\s+/g, ' ').trim();
}

export function isVisible(el) {
  if (!el || !el.isConnected) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function isDisabled(el) {
  if (!el) return true;
  return Boolean(
    el.disabled ||
    el.getAttribute('aria-disabled') === 'true' ||
    el.classList.contains('mat-mdc-button-disabled')
  );
}

export async function waitFor(predicate, timeoutMs = 10000, intervalMs = 150) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const result = predicate();
      if (result) return result;
    } catch {
      // Ignore transient DOM query errors while Angular updates the view.
    }
    await sleep(intervalMs);
  }
  return null;
}

export function getPromptBox() {
  const boxes = Array.from(document.querySelectorAll(SELECTORS.PROMPT_BOX));
  return boxes.find(isVisible) || boxes[0] || document;
}

export function getOverlayContainer() {
  return document.querySelector(SELECTORS.CDK_OVERLAY_CONTAINER);
}

export function getPickerPopover() {
  return getOverlayContainer()?.querySelector(SELECTORS.PICKER_POPOVER) || null;
}

export function getSettingsPanel() {
  return getOverlayContainer()?.querySelector(SELECTORS.SETTINGS_PANEL) || null;
}

export function getAddIngredientsButton() {
  const box = getPromptBox();
  return (
    box.querySelector(SELECTORS.ADD_INGREDIENTS_BTN) ||
    box.querySelector(SELECTORS.FRAME_TRIGGER_BTN) ||
    null
  );
}

export function getStartGenerationButton() {
  const box = getPromptBox();
  const candidates = Array.from(box.querySelectorAll(SELECTORS.START_GENERATION_BTN));
  return candidates.find(isVisible) || candidates[0] || null;
}

export function getPromptEditor() {
  const box = getPromptBox();
  return box.querySelector(SELECTORS.PROMPT_EDITOR) || null;
}

export function safeClick(el) {
  if (!el) return false;
  try {
    el.scrollIntoView({ block: 'center', inline: 'center' });
  } catch {
    // Ignore scroll errors on detached/fixed elements.
  }
  try {
    el.click();
    return true;
  } catch {
    const rect = el.getBoundingClientRect();
    el.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
        button: 0
      })
    );
    return true;
  }
}

export function sendEscapeKey() {
  const evt = new KeyboardEvent('keydown', {
    key: 'Escape',
    code: 'Escape',
    keyCode: 27,
    which: 27,
    bubbles: true,
    cancelable: true
  });
  document.dispatchEvent(evt);
  window.dispatchEvent(evt);
}

export function hasActiveOverlay() {
  const container = getOverlayContainer();
  if (!container) return false;
  const panes = Array.from(container.querySelectorAll(SELECTORS.CDK_OVERLAY_PANE));
  return panes.some((pane) => {
    if (!pane.children.length) return false;
    if (pane.querySelector(SELECTORS.MAT_MENU_PANEL)) return true;
    return !pane.querySelector('.mat-mdc-tooltip, [class*="tooltip"], [role="tooltip"]');
  });
}

export async function dismissOverlays() {
  for (let attempt = 0; attempt < 8 && hasActiveOverlay(); attempt += 1) {
    const container = getOverlayContainer();
    const closeBtn = container?.querySelector(
      'button[aria-label="Close"], button.header-close-btn, button[aria-label*="close" i]'
    );
    if (closeBtn && isVisible(closeBtn)) {
      safeClick(closeBtn);
      await sleep(220);
      if (!hasActiveOverlay()) return true;
    }

    const backdrops = Array.from(container?.querySelectorAll(SELECTORS.CDK_OVERLAY_BACKDROP) || []);
    if (backdrops.length) {
      backdrops.forEach((b) => safeClick(b));
      await sleep(200);
      if (!hasActiveOverlay()) return true;
    }

    sendEscapeKey();
    await sleep(200);
  }
  return !hasActiveOverlay();
}

export function applyUploadVeil() {
  if (document.getElementById(VEIL_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = VEIL_STYLE_ID;
  style.textContent = `${SELECTORS.CDK_OVERLAY_CONTAINER} { opacity: 0 !important; pointer-events: none !important; }`;
  (document.head || document.documentElement).appendChild(style);
}

export function removeUploadVeil() {
  const existing = document.getElementById(VEIL_STYLE_ID);
  if (existing) existing.remove();
}

export async function armFileInputInterceptor() {
  const res = await chrome.runtime.sendMessage({ type: MSG.BG_ARM_FILE_INTERCEPTOR });
  if (!res?.ok) {
    throw new Error(res?.error || 'Failed to arm MAIN-world file input interceptor.');
  }
  return true;
}

export async function requestTrustedClick(el) {
  if (!el || !isVisible(el)) {
    throw new Error('Target element for trusted click is not visible.');
  }
  try {
    el.scrollIntoView({ block: 'center', inline: 'center' });
  } catch {
    // Ignore scroll errors.
  }
  await sleep(120);

  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) {
    throw new Error('Target element has zero bounding dimensions.');
  }

  const x = Math.round(rect.left + rect.width / 2);
  const y = Math.round(rect.top + rect.height / 2);

  const topEl = document.elementFromPoint(x, y);
  if (topEl && topEl !== el && !el.contains(topEl)) {
    await dismissOverlays();
    await sleep(150);
  }

  const res = await chrome.runtime.sendMessage({
    type: MSG.BG_TRUSTED_CLICK,
    x,
    y
  });

  if (!res?.ok) {
    // Graceful fallback to synthetic click if debugger is unavailable/detached.
    safeClick(el);
    return { ok: true, fallback: true, warning: res?.error };
  }
  return { ok: true, fallback: false };
}

export function sendLog(level, message) {
  chrome.runtime.sendMessage({
    type: MSG.BG_LOG,
    level,
    message
  }).catch(() => {});
}
