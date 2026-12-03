/**
 * Batch Prompt & Asset-Chip Runner (Content Script).
 *
 * Flow per queued prompt:
 * 1. Sync Flow settings (flow-prompt-box-settings: Mode, Model, Aspect Ratio, Output Count).
 * 2. Clear .ProseMirror[contenteditable="true"] and existing flow-ingredient-bar chips.
 * 3. Resolve @Alias / attached asset refs from uploaded library, open Asset Picker,
 *    search/match by mediaId / /asb/ token / title, and click "Add to prompt" until
 *    flow-ingredient-bar finishes loading.
 * 4. Insert prompt text into .ProseMirror via ClipboardEvent("paste") with DataTransfer
 *    (fallback: document.execCommand("insertText") and beforeinput InputEvent).
 * 5. Click button[aria-label="Start generation"] via trusted chrome.debugger click,
 *    wait for flow-pending-tile to resolve, and collect generated image/video URLs.
 */

import { SELECTORS, extractMediaId, extractAsbToken } from '../shared/selectors.js';
import {
  sleep,
  waitFor,
  normalizeText,
  isVisible,
  isDisabled,
  safeClick,
  getPromptBox,
  getOverlayContainer,
  getPickerPopover,
  getSettingsPanel,
  getPromptEditor,
  getStartGenerationButton,
  dismissOverlays,
  requestTrustedClick,
  sendLog
} from './dom-helpers.js';
import { openAssetPicker, switchPickerTab } from './upload-engine.js';

// ---------------------------------------------------------------------------
// 1. Settings Synchronization (flow-prompt-box-settings)
// ---------------------------------------------------------------------------

function readRadioGroup(panel, matcher) {
  const groups = Array.from(panel.querySelectorAll('[role="radiogroup"], .toggle-group, .setting-row'));
  for (const group of groups) {
    const buttons = Array.from(group.querySelectorAll('button[role="radio"], button'));
    if (!buttons.length) continue;
    if (matcher(group, buttons)) {
      return buttons;
    }
  }
  return [];
}

function selectRadioOption(buttons, predicate) {
  const target = buttons.find((btn) => {
    const text = normalizeText(
      Array.from(btn.querySelectorAll('.toggle-text')).map((n) => n.textContent).join(' ') ||
      btn.textContent ||
      btn.getAttribute('aria-label') ||
      ''
    );
    return predicate(text, btn);
  });
  if (!target) return false;
  if (target.getAttribute('aria-checked') === 'true' || target.classList.contains('active')) {
    return true;
  }
  safeClick(target);
  return true;
}

async function syncFlowSettings(settings = {}) {
  const box = getPromptBox();
  const trigger = box.querySelector(SELECTORS.SETTINGS_TRIGGER);
  if (!trigger) {
    sendLog('warn', 'Settings trigger button not found; keeping current Flow settings.');
    return;
  }

  let panel = getSettingsPanel();
  if (!panel || !isVisible(panel)) {
    safeClick(trigger);
    panel = await waitFor(() => {
      const p = getSettingsPanel();
      return p && isVisible(p) ? p : null;
    }, 3500, 100);
  }

  if (!panel) {
    sendLog('warn', 'flow-prompt-box-settings panel did not open; skipping settings sync.');
    return;
  }

  // Mode: Image vs Video
  if (settings.mode) {
    const desiredMode = String(settings.mode).toLowerCase();
    const modeBtns = readRadioGroup(panel, (_g, btns) =>
      btns.some((b) => /image/i.test(b.textContent || '')) &&
      btns.some((b) => /video/i.test(b.textContent || ''))
    );
    if (modeBtns.length) {
      selectRadioOption(modeBtns, (text) => text.toLowerCase().includes(desiredMode));
      await sleep(220);
    }
  }

  // Aspect Ratio: 16:9, 9:16, 1:1
  if (settings.aspectRatio) {
    const desiredRatio = String(settings.aspectRatio).replace(/\s+/g, '').toLowerCase();
    const ratioBtns = readRadioGroup(panel, (_g, btns) =>
      btns.some((b) => /\d+:\d+/.test(b.textContent || ''))
    );
    if (ratioBtns.length) {
      selectRadioOption(ratioBtns, (text) => text.replace(/\s+/g, '').toLowerCase().includes(desiredRatio));
      await sleep(180);
    }
  }

  // Output Count: 1..4
  if (settings.outputCount) {
    const desiredCount = parseInt(settings.outputCount, 10);
    const countBtns = readRadioGroup(panel, (_g, btns) =>
      btns.some((b) => /^x?\s*[1-4]$/.test(normalizeText(b.textContent || '')))
    );
    if (countBtns.length && desiredCount >= 1 && desiredCount <= 4) {
      selectRadioOption(countBtns, (text) => {
        const m = text.match(/\d+/);
        return m && Number(m[0]) === desiredCount;
      });
      await sleep(180);
    }
  }

  // Model dropdown inside flow-prompt-box-settings
  if (settings.model) {
    const desiredModel = normalizeText(settings.model).toLowerCase();
    const modelTrigger = Array.from(panel.querySelectorAll('button')).find(
      (b) =>
        b.getAttribute('aria-haspopup') === 'menu' ||
        b.getAttribute('aria-haspopup') === 'listbox' ||
        /arrow_drop_down/i.test(b.textContent || '')
    );

    if (modelTrigger && !normalizeText(modelTrigger.textContent).toLowerCase().includes(desiredModel)) {
      safeClick(modelTrigger);
      const menu = await waitFor(
        () => getOverlayContainer()?.querySelector(SELECTORS.MAT_MENU_PANEL) || null,
        2500,
        100
      );
      if (menu) {
        const items = Array.from(menu.querySelectorAll('[role="menuitem"], [role="option"], button'));
        const match = items.find((item) =>
          normalizeText(item.textContent).toLowerCase().includes(desiredModel)
        );
        if (match) {
          safeClick(match);
          await sleep(220);
        } else {
          await dismissOverlays();
        }
      }
    }
  }

  await dismissOverlays();
}

// ---------------------------------------------------------------------------
// 2. Clear Prompt Editor & Ingredient Chips
// ---------------------------------------------------------------------------

function readEditorText(editor) {
  if (!editor) return '';
  const clone = editor.cloneNode(true);
  clone.querySelectorAll('.prosemirror-placeholder, .ProseMirror-widget').forEach((n) => n.remove());
  clone.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  return normalizeText(clone.textContent || '');
}

async function clearPromptAndChips() {
  const box = getPromptBox();
  const clearBtn = box.querySelector(SELECTORS.CLEAR_PROMPT_BTN);
  if (clearBtn && isVisible(clearBtn) && !isDisabled(clearBtn)) {
    safeClick(clearBtn);
    await sleep(220);
  }

  // Clear ProseMirror editor directly
  const editor = getPromptEditor();
  if (editor) {
    editor.focus();
    try {
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(editor);
      sel.removeAllRanges();
      sel.addRange(range);
      document.execCommand('delete', false);
    } catch {
      editor.textContent = '';
    }
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(150);
  }

  // Remove any remaining chips in flow-ingredient-bar
  for (let i = 0; i < 12; i += 1) {
    const chipBtn = box.querySelector(SELECTORS.INGREDIENT_CHIP_BTN);
    if (!chipBtn) break;

    const removeIcon = chipBtn.querySelector('.hover-icon-overlay, mat-icon, button[aria-label*="remove" i]');
    safeClick(removeIcon || chipBtn);
    await sleep(200);

    // If clicking opened a chip menu, click Delete/Remove
    if (box.querySelector(SELECTORS.INGREDIENT_CHIP_BTN) === chipBtn) {
      const menuItem = Array.from(
        getOverlayContainer()?.querySelectorAll('[role="menuitem"], button') || []
      ).find((el) => /remove|delete|close/i.test(normalizeText(el.textContent)));
      if (menuItem) {
        safeClick(menuItem);
        await sleep(200);
      } else {
        await dismissOverlays();
        break;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Attach Asset Chips from Uploaded Library
// ---------------------------------------------------------------------------

function readIngredientChips() {
  const box = getPromptBox();
  return Array.from(box.querySelectorAll(SELECTORS.INGREDIENT_CHIP_IMG)).map((img) => ({
    img,
    src: img.src || '',
    mediaId: extractMediaId(img.src || ''),
    token: extractAsbToken(img.src || '')
  }));
}

function getIngredientChipCount() {
  const box = getPromptBox();
  return box.querySelectorAll(SELECTORS.INGREDIENT_CHIP_ALL).length;
}

function matchAssetItem(item, assetRef) {
  if (assetRef.mediaId && item.mediaId && item.mediaId === assetRef.mediaId.toLowerCase()) {
    return true;
  }
  if (assetRef.token && item.token) {
    const a = item.token.slice(0, 40);
    const b = assetRef.token.slice(0, 40);
    if (a.length >= 20 && a === b) return true;
  }
  const titleLower = item.title.toLowerCase();
  if (assetRef.alias && titleLower === assetRef.alias.toLowerCase()) {
    return true;
  }
  if (assetRef.fileName) {
    const stem = assetRef.fileName.replace(/\.[a-z0-9]{2,5}$/i, '').toLowerCase();
    if (titleLower === assetRef.fileName.toLowerCase() || titleLower === stem) {
      return true;
    }
  }
  return false;
}

async function attachAssetChip(assetRef) {
  const beforeImgs = readIngredientChips();
  const beforeCount = getIngredientChipCount();

  const popover = await openAssetPicker();
  await switchPickerTab(popover, 'Uploads');

  // If search box is available, filter by alias or filename stem
  const searchInput = popover.querySelector(SELECTORS.PICKER_SEARCH_INPUT);
  if (searchInput && (assetRef.alias || assetRef.fileName)) {
    const query = assetRef.alias || assetRef.fileName.replace(/\.[a-z0-9]{2,5}$/i, '');
    searchInput.focus();
    searchInput.value = query;
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(350);
  }

  const findMatch = () => {
    const root = getPickerPopover() || popover;
    const items = Array.from(root.querySelectorAll(SELECTORS.ASSET_ITEM)).map((btn) => {
      const img = btn.querySelector('img');
      const src = img?.src || '';
      return {
        btn,
        src,
        title: normalizeText(btn.querySelector(SELECTORS.ASSET_TITLE)?.textContent || ''),
        mediaId: extractMediaId(src),
        token: extractAsbToken(src)
      };
    });
    return items.find((it) => matchAssetItem(it, assetRef)) || null;
  };

  let matched = await waitFor(findMatch, 3500, 150);

  // If search narrowed too aggressively, clear search and check full Uploads + All list
  if (!matched && searchInput && searchInput.value) {
    searchInput.value = '';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(350);
    matched = await waitFor(findMatch, 3000, 150);
  }

  if (!matched) {
    await switchPickerTab(getPickerPopover() || popover, 'All');
    await sleep(300);
    matched = await waitFor(findMatch, 3000, 150);
  }

  if (!matched) {
    await dismissOverlays();
    throw new Error(`Could not locate uploaded asset "@${assetRef.alias || assetRef.fileName}" in Flow Asset Picker.`);
  }

  // Click the asset tile (either adds directly or opens detail pane with "Add to prompt")
  safeClick(matched.btn);
  await sleep(300);

  const currentPopover = getPickerPopover();
  if (currentPopover) {
    const addBtn =
      currentPopover.querySelector(SELECTORS.ADD_TO_PROMPT_BTN) ||
      Array.from(currentPopover.querySelectorAll('button')).find((b) =>
        /add to prompt/i.test(normalizeText(b.textContent))
      );
    if (addBtn && !isDisabled(addBtn)) {
      safeClick(addBtn);
    }
  }

  // Wait for flow-ingredient-bar to show the new chip
  const chipLoaded = await waitFor(() => {
    const imgs = readIngredientChips();
    const verifiedByIdentity = imgs.some(
      (c) =>
        (assetRef.mediaId && c.mediaId === assetRef.mediaId.toLowerCase()) ||
        (assetRef.token && c.token && c.token.slice(0, 40) === assetRef.token.slice(0, 40))
    );
    if (verifiedByIdentity) return true;
    return imgs.length > beforeImgs.length || getIngredientChipCount() > beforeCount;
  }, 6000, 150);

  await dismissOverlays();

  if (!chipLoaded) {
    throw new Error(`Asset "@${assetRef.alias || assetRef.fileName}" did not appear in flow-ingredient-bar.`);
  }

  // Brief settle for chip loading spinner if any
  await sleep(250);
  return true;
}

// ---------------------------------------------------------------------------
// 4. Insert Prompt Text into .ProseMirror
// ---------------------------------------------------------------------------

function dispatchPaste(editor, text) {
  const dt = new DataTransfer();
  dt.setData('text/plain', text);
  const pasteEvt = new ClipboardEvent('paste', {
    bubbles: true,
    cancelable: true,
    clipboardData: dt
  });
  editor.dispatchEvent(pasteEvt);
  return pasteEvt.defaultPrevented;
}

function selectAllInEditor(editor) {
  try {
    const sel = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(editor);
    sel.removeAllRanges();
    sel.addRange(range);
  } catch {
    // Ignore selection errors.
  }
}

async function insertPromptText(promptText) {
  await dismissOverlays();
  const editor = getPromptEditor();
  if (!editor) {
    throw new Error('Flow .ProseMirror prompt editor not found.');
  }

  const expected = normalizeText(promptText);
  const isInserted = () => normalizeText(readEditorText(getPromptEditor())) === expected;

  // Attempt 1: ClipboardEvent("paste") with DataTransfer
  editor.focus();
  selectAllInEditor(editor);
  dispatchPaste(editor, promptText);
  await sleep(250);
  if (isInserted()) return true;

  // Attempt 2: document.execCommand("insertText") fallback
  editor.focus();
  selectAllInEditor(editor);
  try {
    document.execCommand('insertText', false, promptText);
  } catch {
    // Ignore execCommand deprecation errors.
  }
  await sleep(250);
  if (isInserted()) return true;

  // Attempt 3: InputEvent("beforeinput") fallback
  editor.focus();
  selectAllInEditor(editor);
  try {
    editor.dispatchEvent(
      new InputEvent('beforeinput', {
        inputType: 'insertText',
        data: promptText,
        bubbles: true,
        cancelable: true
      })
    );
  } catch {
    // Ignore InputEvent errors.
  }
  await sleep(250);

  if (!isInserted()) {
    throw new Error('Failed to insert prompt text into Flow .ProseMirror editor.');
  }
  return true;
}

// ---------------------------------------------------------------------------
// 5. Submit Generation & Collect Output Media URLs
// ---------------------------------------------------------------------------

function collectGeneratedMediaUrls() {
  const urls = [];
  const nodes = Array.from(document.querySelectorAll(SELECTORS.GENERATED_MEDIA));
  for (const node of nodes) {
    const src = node.currentSrc || node.src || '';
    if (/^https?:\/\//i.test(src) && !urls.includes(src)) {
      urls.push(src);
    }
  }
  return urls;
}

function getPendingTileCount() {
  return document.querySelectorAll(SELECTORS.PENDING_TILE).length;
}

export async function runPromptItem({ promptText, assets = [], settings = {} }) {
  if (!promptText || !promptText.trim()) {
    throw new Error('Prompt text is empty.');
  }

  // Step 1: Sync settings
  sendLog('info', `Syncing Flow settings (${settings.mode || 'Image'} / ${settings.aspectRatio || '16:9'} / x${settings.outputCount || 1})...`);
  await syncFlowSettings(settings);

  // Step 2: Clear editor and existing ingredient chips
  await clearPromptAndChips();

  // Step 3: Attach resolved @Alias / bound assets
  for (const assetRef of assets) {
    sendLog('info', `Binding asset chip "@${assetRef.alias || assetRef.fileName}"...`);
    await attachAssetChip(assetRef);
  }

  // Step 4: Insert prompt text into .ProseMirror
  await insertPromptText(promptText);

  // Snapshot existing media URLs and pending tiles before clicking Start generation
  const beforeMedia = new Set(collectGeneratedMediaUrls());
  const beforePending = getPendingTileCount();

  // Step 5: Trusted click on Start generation button
  const startBtn = await waitFor(() => {
    const btn = getStartGenerationButton();
    return btn && isVisible(btn) && !isDisabled(btn) ? btn : null;
  }, 5000, 150);

  if (!startBtn) {
    throw new Error('"Start generation" button is missing or disabled.');
  }

  sendLog('info', 'Clicking "Start generation" via trusted debugger click...');
  await requestTrustedClick(startBtn);

  // Wait briefly for a flow-pending-tile to appear
  await waitFor(() => getPendingTileCount() > beforePending, 10000, 200);
  sendLog('info', 'Generation queued; waiting for flow-pending-tile to resolve...');

  // Wait for pending tiles to clear OR new media URLs to appear (up to 4 minutes for video)
  const timeoutMs = String(settings.mode || '').toLowerCase() === 'video' ? 240000 : 120000;
  const startTime = Date.now();
  let newUrls = [];

  while (Date.now() - startTime < timeoutMs) {
    const currentUrls = collectGeneratedMediaUrls().filter((u) => !beforeMedia.has(u));
    const pendingNow = getPendingTileCount();

    if (currentUrls.length > 0 && pendingNow <= beforePending) {
      newUrls = currentUrls;
      break;
    }

    // Check for Flow error alerts
    const alertEl = document.querySelector('[role="alert"], .sc-error-message');
    if (alertEl && isVisible(alertEl)) {
      const alertText = normalizeText(alertEl.textContent || '');
      if (/error|failed|unable|policy|violat|limit/i.test(alertText)) {
        throw new Error(`Flow generation error: ${alertText}`);
      }
    }

    await sleep(1000);
  }

  if (!newUrls.length) {
    // Final sweep in case URLs rendered right at the boundary
    newUrls = collectGeneratedMediaUrls().filter((u) => !beforeMedia.has(u));
  }

  return {
    ok: true,
    outputUrls: newUrls
  };
}
