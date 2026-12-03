/**
 * Automated Batch File Upload Engine (Content Script).
 *
 * Flow per un-uploaded file:
 * 1. Open Flow's Asset Picker and switch to the "Uploads" tab.
 * 2. Arm MAIN-world <input type="file"> click interceptor, click "Upload media",
 *    inject File via DataTransfer, and dispatch input + change events.
 * 3. Optionally apply .cdk-overlay-container { opacity: 0 !important; } veil.
 * 4. Poll button.asset-item img until a new https:// URL appears, extract mediaId
 *    (UUID) and /asb/ token, optionally rename the asset in Flow to match alias,
 *    close the picker, and return placement metadata.
 */

import { SELECTORS, extractMediaId, extractAsbToken } from '../shared/selectors.js';
import {
  sleep,
  waitFor,
  normalizeText,
  isVisible,
  isDisabled,
  safeClick,
  getOverlayContainer,
  getPickerPopover,
  getAddIngredientsButton,
  dismissOverlays,
  applyUploadVeil,
  removeUploadVeil,
  armFileInputInterceptor,
  sendLog
} from './dom-helpers.js';

function base64ToFile(base64, fileName, mime) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], fileName, { type: mime || 'image/png' });
}

export async function openAssetPicker() {
  const existing = getPickerPopover();
  if (existing && isVisible(existing)) {
    return existing;
  }

  await dismissOverlays();
  const trigger = getAddIngredientsButton();
  if (!trigger) {
    throw new Error('Flow "Add ingredients" button not found. Ensure a Flow project composer is open.');
  }

  safeClick(trigger);
  const popover = await waitFor(() => {
    const p = getPickerPopover();
    return p && isVisible(p) ? p : null;
  }, 5000, 120);

  if (!popover) {
    throw new Error('Flow Asset Picker popover did not open.');
  }
  await sleep(300);
  return popover;
}

export async function switchPickerTab(popover, tabName = 'Uploads') {
  const target = normalizeText(tabName).toLowerCase();

  // Check if a filter dropdown button is present (Flow uses a filter dropdown or tab list)
  const filterBtn = popover.querySelector(
    'button.filter-trigger, button[aria-haspopup="listbox"], button[aria-haspopup="menu"]'
  );
  if (filterBtn && normalizeText(filterBtn.textContent).toLowerCase().includes(target)) {
    return true;
  }

  // Try direct tab/list buttons inside the popover
  const tabCandidates = Array.from(
    popover.querySelectorAll('button, [role="tab"], mat-list-item, [role="option"]')
  );
  const directTab = tabCandidates.find((el) => {
    const text = normalizeText(el.textContent).toLowerCase();
    return text === target || text.startsWith(`${target} `);
  });

  if (directTab) {
    safeClick(directTab);
    await sleep(350);
    return true;
  }

  // Fallback: open filter panel if present
  if (filterBtn) {
    safeClick(filterBtn);
    const panel = await waitFor(
      () => getOverlayContainer()?.querySelector(SELECTORS.FILTER_PANEL) || null,
      3000,
      100
    );
    if (panel) {
      const option = Array.from(panel.querySelectorAll('[role="option"], button')).find((el) =>
        normalizeText(el.textContent).toLowerCase().includes(target)
      );
      if (option) {
        safeClick(option);
        await sleep(350);
        return true;
      }
    }
  }

  return false;
}

function findUploadMediaButton(popover) {
  const root = popover || document;
  const buttons = Array.from(root.querySelectorAll('button'));
  return (
    buttons.find((btn) => {
      if (isDisabled(btn)) return false;
      const text = normalizeText(btn.innerText || btn.textContent || '');
      if (/upload\s*media/i.test(text)) return true;
      const icons = Array.from(btn.querySelectorAll('i, mat-icon, .material-symbols-outlined, .google-symbols'));
      return icons.some((ic) => normalizeText(ic.textContent).toLowerCase() === 'upload');
    }) || null
  );
}

function readPickerAssetItems(popover) {
  const root = popover || getPickerPopover() || document;
  return Array.from(root.querySelectorAll(SELECTORS.ASSET_ITEM)).map((btn) => {
    const img = btn.querySelector('img');
    const src = img?.src || '';
    const title = normalizeText(btn.querySelector(SELECTORS.ASSET_TITLE)?.textContent || '');
    return {
      btn,
      img,
      src,
      title,
      mediaId: extractMediaId(src) || extractMediaId(btn.getAttribute('data-asset-id') || ''),
      token: extractAsbToken(src)
    };
  });
}

async function tryRenameUploadedAsset(itemBtn, alias) {
  if (!itemBtn || !alias) return false;
  try {
    // Look for an overflow/more menu button on the asset tile
    const moreBtn = itemBtn.querySelector(
      'button[aria-label*="more" i], button[aria-label*="options" i], button.more-btn'
    );
    if (!moreBtn) return false;

    safeClick(moreBtn);
    await sleep(250);

    const menuPanel = await waitFor(
      () => getOverlayContainer()?.querySelector(SELECTORS.MAT_MENU_PANEL) || null,
      2000,
      100
    );
    if (!menuPanel) return false;

    const renameMenuItem = Array.from(menuPanel.querySelectorAll('[role="menuitem"], button')).find((el) =>
      /rename/i.test(normalizeText(el.textContent))
    );
    if (!renameMenuItem) {
      await dismissOverlays();
      return false;
    }

    safeClick(renameMenuItem);
    const input = await waitFor(
      () => document.querySelector('input.item-rename-input, input[aria-label*="rename" i], .cdk-overlay-pane input[type="text"]'),
      2500,
      100
    );
    if (!input) return false;

    input.focus();
    input.select();
    input.value = alias;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true })
    );
    await sleep(300);
    return true;
  } catch {
    return false;
  }
}

export async function uploadLocalFileToFlow({
  fileName,
  mime,
  base64,
  alias = '',
  hideUploadVeil = true,
  renameInFlow = true
}) {
  if (!fileName || !base64) {
    throw new Error('Missing file payload for upload.');
  }

  const file = base64ToFile(base64, fileName, mime);
  const baseStem = fileName.replace(/\.[a-z0-9]{2,5}$/i, '').toLowerCase();

  if (hideUploadVeil) {
    applyUploadVeil();
  }

  try {
    const popover = await openAssetPicker();
    const tabSwitched = await switchPickerTab(popover, 'Uploads');
    sendLog('info', `Asset picker opened for "${alias || fileName}" (Uploads tab: ${tabSwitched ? 'selected' : 'default'}).`);

    // Snapshot existing asset srcs before uploading
    const existingSrcs = new Set(
      readPickerAssetItems(popover)
        .map((item) => item.src)
        .filter(Boolean)
    );

    const uploadBtn = findUploadMediaButton(popover);
    if (!uploadBtn) {
      throw new Error('Flow "Upload media" button not found inside Asset Picker.');
    }

    // Clear stale markers and arm MAIN-world click interceptor
    document.querySelectorAll(SELECTORS.UPLOAD_TARGET_INPUT).forEach((el) => {
      el.removeAttribute('data-fba-upload-target');
    });
    await armFileInputInterceptor();

    // Trigger Flow's upload button (MAIN-world interceptor blocks OS dialog and tags the input)
    safeClick(uploadBtn);

    const fileInput = await waitFor(() => {
      const tagged = Array.from(document.querySelectorAll(SELECTORS.UPLOAD_TARGET_INPUT)).sort(
        (a, b) =>
          Number(b.getAttribute('data-fba-upload-target') || 0) -
          Number(a.getAttribute('data-fba-upload-target') || 0)
      );
      if (tagged.length) return tagged[0];
      // Fallback: check any recently created file input in DOM
      const fallback = Array.from(document.querySelectorAll('input[type="file"]')).pop();
      return fallback || null;
    }, 5000, 100);

    if (!fileInput) {
      throw new Error('Could not intercept Flow <input type="file"> element.');
    }

    // Inject File via DataTransfer
    const dt = new DataTransfer();
    dt.items.add(file);
    fileInput.files = dt.files;
    fileInput.dispatchEvent(new Event('input', { bubbles: true }));
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));

    sendLog('info', `Injected "${fileName}" (${(file.size / 1024).toFixed(1)} KB); waiting for Flow CDN URL...`);

    // Poll button.asset-item img until a new https:// URL appears
    const uploadedItem = await waitFor(() => {
      const items = readPickerAssetItems(getPickerPopover() || popover);
      const fresh = items.filter((item) => /^https:\/\//i.test(item.src) && !existingSrcs.has(item.src));
      if (!fresh.length) return null;

      // Prefer exact filename/stem match if multiple appear, else take newest (first in list)
      const matched = fresh.find(
        (item) =>
          item.title.toLowerCase().includes(baseStem) ||
          (alias && item.title.toLowerCase().includes(alias.toLowerCase()))
      );
      return matched || fresh[0];
    }, 60000, 350);

    if (!uploadedItem) {
      throw new Error(`Timed out waiting for "${fileName}" to finish uploading in Flow.`);
    }

    let renamed = false;
    if (renameInFlow && alias && uploadedItem.title.toLowerCase() !== alias.toLowerCase()) {
      renamed = await tryRenameUploadedAsset(uploadedItem.btn, alias);
    }

    await dismissOverlays();

    return {
      ok: true,
      mediaId: uploadedItem.mediaId,
      token: uploadedItem.token,
      src: uploadedItem.src,
      title: renamed ? alias : uploadedItem.title || alias || fileName,
      renamed
    };
  } finally {
    removeUploadVeil();
    await dismissOverlays().catch(() => {});
  }
}
