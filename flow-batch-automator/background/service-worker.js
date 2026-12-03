/**
 * Background Service Worker (Manifest V3, ES Module).
 *
 * Responsibilities:
 * - Persists queue state, settings, and activity log in chrome.storage.local.
 * - Coordinates sequential upload and prompt execution across Flow tab reloads.
 * - Arms MAIN-world <input type="file"> click interception via chrome.scripting.
 * - Executes trusted clicks via chrome.debugger (Input.dispatchMouseEvent).
 * - Auto-downloads finished outputs into named subfolders via chrome.downloads.
 */

import {
  STORAGE_KEYS,
  ITEM_STATUS,
  RUNNER_STATUS,
  DEFAULT_BATCH_SETTINGS,
  MSG,
  FLOW_URL_PATTERNS,
  ALARM_NAMES
} from '../shared/constants.js';
import { extractProjectIdFromUrl } from '../shared/selectors.js';
import {
  readUploadLibrary,
  saveProjectPlacement,
  getPlacementForProject,
  findRecordByAlias
} from '../shared/upload-store.js';
import { getFileBlob, arrayBufferToBase64 } from '../shared/file-blob-db.js';

const DEBUGGER_IDLE_DETACH_MS = 12000;
const attachedDebuggers = new Map(); // tabId -> { timer }
let loopActive = false;

// ---------------------------------------------------------------------------
// Lifecycle & Side Panel Setup
// ---------------------------------------------------------------------------

chrome.runtime.onInstalled.addListener(() => {
  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  }
});

chrome.runtime.onStartup.addListener(() => {
  resumeIfRunning().catch(() => {});
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm?.name === ALARM_NAMES.RUNNER_KEEPALIVE) {
    resumeIfRunning().catch(() => {});
  }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete' || !tab?.url) return;
  if (!isFlowUrl(tab.url)) return;

  readQueueState().then((queue) => {
    if (queue.status === RUNNER_STATUS.RUNNING && (!queue.activeTabId || queue.activeTabId === tabId)) {
      appendLog('info', 'Flow tab reloaded; resuming batch queue...');
      resumeIfRunning().catch(() => {});
    }
  });
});

chrome.debugger.onDetach.addListener((source) => {
  if (source?.tabId != null) {
    const entry = attachedDebuggers.get(source.tabId);
    if (entry?.timer) clearTimeout(entry.timer);
    attachedDebuggers.delete(source.tabId);
  }
});

// ---------------------------------------------------------------------------
// Storage Helpers
// ---------------------------------------------------------------------------

function defaultQueueState() {
  return {
    status: RUNNER_STATUS.IDLE,
    activeTabId: null,
    activeProjectId: 'default',
    currentItemId: null,
    items: []
  };
}

async function readQueueState() {
  const res = await chrome.storage.local.get(STORAGE_KEYS.QUEUE_STATE);
  const raw = res?.[STORAGE_KEYS.QUEUE_STATE];
  return raw && typeof raw === 'object'
    ? { ...defaultQueueState(), ...raw, items: Array.isArray(raw.items) ? raw.items : [] }
    : defaultQueueState();
}

async function writeQueueState(state) {
  await chrome.storage.local.set({ [STORAGE_KEYS.QUEUE_STATE]: state });
  broadcastStateChange();
  return state;
}

async function readSettings() {
  const res = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
  return { ...DEFAULT_BATCH_SETTINGS, ...(res?.[STORAGE_KEYS.SETTINGS] || {}) };
}

async function writeSettings(partial) {
  const merged = { ...(await readSettings()), ...(partial || {}) };
  await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: merged });
  broadcastStateChange();
  return merged;
}

async function readLog() {
  const res = await chrome.storage.local.get(STORAGE_KEYS.ACTIVITY_LOG);
  return Array.isArray(res?.[STORAGE_KEYS.ACTIVITY_LOG]) ? res[STORAGE_KEYS.ACTIVITY_LOG] : [];
}

async function appendLog(level, message) {
  const entries = await readLog();
  entries.unshift({
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    at: Date.now(),
    level: level || 'info',
    message: String(message || '')
  });
  const trimmed = entries.slice(0, 150);
  await chrome.storage.local.set({ [STORAGE_KEYS.ACTIVITY_LOG]: trimmed });
  broadcastStateChange();
}

function broadcastStateChange() {
  chrome.runtime.sendMessage({ type: MSG.STATE_CHANGED }).catch(() => {});
}

// ---------------------------------------------------------------------------
// Flow Tab Discovery & Content Script Injection
// ---------------------------------------------------------------------------

function isFlowUrl(url = '') {
  return /^https?:\/\/(flow\.google|flow\.google\.com)(\/|$)/i.test(String(url || ''));
}

async function findActiveFlowTab() {
  // Prefer active tab in current window if it is Google Flow
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (activeTab?.id && isFlowUrl(activeTab.url)) {
    return activeTab;
  }

  // Fallback to any open Google Flow tab
  const flowTabs = await chrome.tabs.query({ url: FLOW_URL_PATTERNS });
  return flowTabs[0] || null;
}

async function ensureContentScriptReady(tabId) {
  try {
    const ping = await chrome.tabs.sendMessage(tabId, { type: MSG.CS_PING });
    if (ping?.ok) return ping;
  } catch {
    // Content script not injected yet; inject loader.js now.
  }

  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['content/loader.js']
  });

  // Give the ES6 dynamic import a moment to attach its listener
  for (let i = 0; i < 15; i += 1) {
    await sleep(150);
    try {
      const ping = await chrome.tabs.sendMessage(tabId, { type: MSG.CS_PING });
      if (ping?.ok) return ping;
    } catch {
      // Wait for listener registration
    }
  }
  throw new Error('Google Flow content script did not respond. Please refresh the Flow tab.');
}

// ---------------------------------------------------------------------------
// MAIN-World File Input Click Interceptor
// ---------------------------------------------------------------------------

async function armFileInputInterceptorOnTab(tabId) {
  await chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    func: () => {
      const origClick = HTMLInputElement.prototype.click;
      if (origClick && origClick.__fbaIntercepted) return;

      const interceptor = function (...args) {
        if (this.type !== 'file') {
          return origClick.apply(this, args);
        }
        this.setAttribute('data-fba-upload-target', String(Date.now()));
        if (HTMLInputElement.prototype.click === interceptor) {
          HTMLInputElement.prototype.click = origClick;
        }
        // Do NOT call origClick so the native OS file dialog never blocks automation.
      };
      interceptor.__fbaIntercepted = true;
      HTMLInputElement.prototype.click = interceptor;

      // Safety auto-restore after 20 seconds
      setTimeout(() => {
        if (HTMLInputElement.prototype.click === interceptor) {
          HTMLInputElement.prototype.click = origClick;
        }
      }, 20000);
    }
  });
}

// ---------------------------------------------------------------------------
// Trusted Click via chrome.debugger (Input.dispatchMouseEvent)
// ---------------------------------------------------------------------------

async function detachDebugger(tabId) {
  const entry = attachedDebuggers.get(tabId);
  if (entry?.timer) clearTimeout(entry.timer);
  attachedDebuggers.delete(tabId);
  try {
    await chrome.debugger.detach({ tabId });
  } catch {
    // Already detached.
  }
}

function scheduleDebuggerDetach(tabId) {
  const existing = attachedDebuggers.get(tabId);
  if (existing?.timer) clearTimeout(existing.timer);
  const timer = setTimeout(() => {
    detachDebugger(tabId).catch(() => {});
  }, DEBUGGER_IDLE_DETACH_MS);
  attachedDebuggers.set(tabId, { timer });
}

async function performTrustedClick(tabId, x, y) {
  const target = { tabId };
  try {
    if (!attachedDebuggers.has(tabId)) {
      await chrome.debugger.attach(target, '1.3');
    }

    const baseParams = {
      x: Number(x),
      y: Number(y),
      button: 'left',
      clickCount: 1
    };

    await chrome.debugger.sendCommand(target, 'Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: baseParams.x,
      y: baseParams.y
    });
    await chrome.debugger.sendCommand(target, 'Input.dispatchMouseEvent', {
      ...baseParams,
      type: 'mousePressed',
      buttons: 1
    });
    await chrome.debugger.sendCommand(target, 'Input.dispatchMouseEvent', {
      ...baseParams,
      type: 'mouseReleased',
      buttons: 0
    });

    scheduleDebuggerDetach(tabId);
    return { ok: true };
  } catch (err) {
    await detachDebugger(tabId);
    return { ok: false, error: err?.message || String(err) };
  }
}

// ---------------------------------------------------------------------------
// Auto-Download Outputs via chrome.downloads (with Offscreen helper fallback)
// ---------------------------------------------------------------------------

function sanitizeFilenameSegment(str = '') {
  return String(str || '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 60) || 'output';
}

function guessExtensionFromUrl(url = '', mode = 'Image') {
  if (/\.mp4(\?|$)/i.test(url) || String(mode).toLowerCase() === 'video') return 'mp4';
  if (/\.webp(\?|$)/i.test(url)) return 'webp';
  if (/\.jpe?g(\?|$)/i.test(url)) return 'jpg';
  return 'png';
}

async function ensureOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL('offscreen/offscreen.html');
  if (chrome.runtime.getContexts) {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: [offscreenUrl]
    });
    if (contexts.length > 0) return;
  }
  await chrome.offscreen.createDocument({
    url: 'offscreen/offscreen.html',
    reasons: ['BLOBS'],
    justification: 'Create temporary Blob URLs for chrome.downloads media exports.'
  });
}

async function downloadGeneratedOutputs(item, outputUrls, settings) {
  if (!settings.autoDownload || !Array.isArray(outputUrls) || !outputUrls.length) {
    return [];
  }

  const folder = sanitizeFilenameSegment(settings.downloadSubfolder || 'FlowBatchAutomator');
  const wavePart = item.wave ? `${sanitizeFilenameSegment(item.wave)}/` : '';
  const seq = String(item.index ?? 1).padStart(3, '0');
  const labelSlug = sanitizeFilenameSegment(item.label || item.prompt.slice(0, 32));
  const downloadIds = [];

  for (let i = 0; i < outputUrls.length; i += 1) {
    const url = outputUrls[i];
    const ext = guessExtensionFromUrl(url, settings.mode);
    const variant = outputUrls.length > 1 ? `_v${i + 1}` : '';
    const filename = `${folder}/${wavePart}${seq}_${labelSlug}${variant}.${ext}`;

    try {
      let targetUrl = url;
      if (url.startsWith('data:')) {
        await ensureOffscreenDocument();
        const [header, base64] = url.split(',');
        const mimeMatch = header.match(/data:([^;]+)/);
        const res = await chrome.runtime.sendMessage({
          type: MSG.OFFSCREEN_CREATE_BLOB_URL,
          base64,
          mime: mimeMatch ? mimeMatch[1] : 'image/png'
        });
        if (res?.ok && res.url) targetUrl = res.url;
      }

      const id = await chrome.downloads.download({
        url: targetUrl,
        filename,
        conflictAction: 'uniquify',
        saveAs: false
      });
      downloadIds.push({ id, filename });
    } catch (err) {
      await appendLog('warn', `Auto-download failed for ${filename}: ${err?.message || err}`);
    }
  }

  return downloadIds;
}

// ---------------------------------------------------------------------------
// File Upload Orchestration (with SHA-256 Deduplication)
// ---------------------------------------------------------------------------

async function uploadRecordToProject(tabId, projectId, record, settings) {
  const existing = getPlacementForProject(record, projectId);
  if (existing) {
    await appendLog('info', `Skipped "${record.alias}" (SHA-256 already cached in project "${projectId}").`);
    return { skipped: true, placement: existing };
  }

  const blobEntry = await getFileBlob(record.hash);
  if (!blobEntry || !blobEntry.buffer) {
    throw new Error(`Local binary for "${record.alias}" (${record.fileName}) is missing. Re-add the file in Uploads.`);
  }

  const base64 = arrayBufferToBase64(blobEntry.buffer);
  const res = await chrome.tabs.sendMessage(tabId, {
    type: MSG.CS_UPLOAD_FILE,
    payload: {
      fileName: record.fileName,
      mime: record.mime,
      base64,
      alias: record.alias,
      hideUploadVeil: Boolean(settings.hideUploadVeil),
      renameInFlow: Boolean(settings.renameInFlow)
    }
  });

  if (!res?.ok) {
    throw new Error(res?.error || `Upload failed for "${record.alias}".`);
  }

  const updated = await saveProjectPlacement(record.hash, projectId, {
    mediaId: res.mediaId,
    token: res.token,
    src: res.src
  });

  await appendLog('info', `Uploaded "${record.alias}" to project "${projectId}" (mediaId: ${res.mediaId || 'n/a'}).`);
  return { skipped: false, placement: getPlacementForProject(updated, projectId) };
}

async function uploadAllPendingFiles() {
  const tab = await findActiveFlowTab();
  if (!tab?.id) {
    throw new Error('No open Google Flow tab found (https://flow.google/ or https://flow.google.com/).');
  }

  const info = await ensureContentScriptReady(tab.id);
  const projectId = info.projectId || extractProjectIdFromUrl(tab.url);
  const settings = await readSettings();
  const library = await readUploadLibrary();

  let uploadedCount = 0;
  let skippedCount = 0;
  const errors = [];

  for (const record of library.records) {
    try {
      const result = await uploadRecordToProject(tab.id, projectId, record, settings);
      if (result.skipped) skippedCount += 1;
      else uploadedCount += 1;
      broadcastStateChange();
    } catch (err) {
      errors.push({ alias: record.alias, error: err?.message || String(err) });
      await appendLog('error', `Upload error for "${record.alias}": ${err?.message || err}`);
    }
  }

  return { ok: errors.length === 0, projectId, uploadedCount, skippedCount, errors };
}

// ---------------------------------------------------------------------------
// Sequential Prompt Queue Runner
// ---------------------------------------------------------------------------

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function updateItemInStorage(itemId, patch) {
  const queue = await readQueueState();
  const idx = queue.items.findIndex((it) => it.id === itemId);
  if (idx < 0) return queue;
  queue.items[idx] = { ...queue.items[idx], ...patch, updatedAt: Date.now() };
  return writeQueueState(queue);
}

async function resumeIfRunning() {
  const queue = await readQueueState();
  if (queue.status === RUNNER_STATUS.RUNNING && !loopActive) {
    runQueueLoop().catch((err) => {
      appendLog('error', `Queue loop crashed: ${err?.message || err}`);
    });
  }
}

async function runQueueLoop() {
  if (loopActive) return;
  loopActive = true;

  await chrome.alarms.create(ALARM_NAMES.RUNNER_KEEPALIVE, { periodInMinutes: 0.5 });

  try {
    while (true) {
      let queue = await readQueueState();
      if (queue.status !== RUNNER_STATUS.RUNNING) {
        break;
      }

      const nextItem = queue.items.find((it) => it.status === ITEM_STATUS.PENDING);
      if (!nextItem) {
        queue.status = RUNNER_STATUS.IDLE;
        queue.currentItemId = null;
        await writeQueueState(queue);
        await appendLog('info', 'Batch queue completed.');
        break;
      }

      const tab = await findActiveFlowTab();
      if (!tab?.id) {
        queue.status = RUNNER_STATUS.PAUSED;
        queue.currentItemId = null;
        await writeQueueState(queue);
        await appendLog('error', 'Paused: No open Google Flow tab found.');
        break;
      }

      const info = await ensureContentScriptReady(tab.id);
      const projectId = info.projectId || extractProjectIdFromUrl(tab.url);
      const settings = await readSettings();

      queue.activeTabId = tab.id;
      queue.activeProjectId = projectId;
      queue.currentItemId = nextItem.id;
      await writeQueueState(queue);

      try {
        // Resolve bound aliases + explicit asset hashes and upload any missing in this project
        const library = await readUploadLibrary();
        const resolvedRecords = [];
        const seenHashes = new Set();

        const aliasNames = Array.isArray(nextItem.aliases) ? nextItem.aliases : [];
        for (const alias of aliasNames) {
          const rec = findRecordByAlias(library, alias);
          if (!rec) {
            throw new Error(`Referenced @${alias} was not found in the local Upload Library.`);
          }
          if (!seenHashes.has(rec.hash)) {
            seenHashes.add(rec.hash);
            resolvedRecords.push(rec);
          }
        }

        const attachedHashes = Array.isArray(nextItem.assetHashes) ? nextItem.assetHashes : [];
        for (const hash of attachedHashes) {
          const rec = library.records.find((r) => r.hash === hash);
          if (rec && !seenHashes.has(rec.hash)) {
            seenHashes.add(rec.hash);
            resolvedRecords.push(rec);
          }
        }

        // Pre-flight upload for any un-uploaded asset in this Flow project
        const resolvedAssetsForFlow = [];
        if (resolvedRecords.length) {
          await updateItemInStorage(nextItem.id, { status: ITEM_STATUS.UPLOADING, error: '' });
          for (const rec of resolvedRecords) {
            const { placement } = await uploadRecordToProject(tab.id, projectId, rec, settings);
            resolvedAssetsForFlow.push({
              alias: rec.alias,
              fileName: rec.fileName,
              mediaId: placement?.mediaId || '',
              token: placement?.token || '',
              src: placement?.src || ''
            });
          }
        }

        // Re-check status in case user paused/stopped during upload
        const freshQueue = await readQueueState();
        if (freshQueue.status !== RUNNER_STATUS.RUNNING) {
          await updateItemInStorage(nextItem.id, { status: ITEM_STATUS.PENDING });
          break;
        }

        // Execute prompt in Flow
        await updateItemInStorage(nextItem.id, { status: ITEM_STATUS.QUEUED, error: '' });
        const itemSettings = { ...settings, ...(nextItem.settingsOverride || {}) };

        const runRes = await chrome.tabs.sendMessage(tab.id, {
          type: MSG.CS_RUN_PROMPT,
          payload: {
            promptText: nextItem.prompt,
            assets: resolvedAssetsForFlow,
            settings: itemSettings
          }
        });

        if (!runRes?.ok) {
          throw new Error(runRes?.error || 'Prompt execution failed.');
        }

        const outputUrls = Array.isArray(runRes.outputUrls) ? runRes.outputUrls : [];
        const downloads = await downloadGeneratedOutputs(nextItem, outputUrls, itemSettings);

        await updateItemInStorage(nextItem.id, {
          status: ITEM_STATUS.DONE,
          outputUrls,
          downloads,
          error: ''
        });
        await appendLog(
          'info',
          `Completed #${nextItem.index} (${outputUrls.length} output${outputUrls.length === 1 ? '' : 's'}).`
        );
      } catch (err) {
        const errMsg = err?.message || String(err);
        await updateItemInStorage(nextItem.id, {
          status: ITEM_STATUS.ERROR,
          error: errMsg
        });
        await appendLog('error', `Item #${nextItem.index} failed: ${errMsg}`);
      }

      // Configurable pacing delay before next prompt
      const postSettings = await readSettings();
      const postQueue = await readQueueState();
      if (postQueue.status !== RUNNER_STATUS.RUNNING) break;

      const hasMore = postQueue.items.some((it) => it.status === ITEM_STATUS.PENDING);
      if (hasMore && postSettings.pacingDelayMs > 0) {
        await sleep(Number(postSettings.pacingDelayMs) || 2000);
      }
    }
  } finally {
    loopActive = false;
    await chrome.alarms.clear(ALARM_NAMES.RUNNER_KEEPALIVE).catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// Runtime Message Router
// ---------------------------------------------------------------------------

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return false;

  const handle = async () => {
    switch (message.type) {
      case MSG.GET_STATE: {
        const [queue, settings, library, log, flowTab] = await Promise.all([
          readQueueState(),
          readSettings(),
          readUploadLibrary(),
          readLog(),
          findActiveFlowTab()
        ]);
        const projectId = flowTab?.url ? extractProjectIdFromUrl(flowTab.url) : queue.activeProjectId;
        return {
          ok: true,
          queue,
          settings,
          library,
          log,
          flowTab: flowTab ? { id: flowTab.id, url: flowTab.url, title: flowTab.title, projectId } : null
        };
      }

      case MSG.GET_ACTIVE_FLOW_TAB: {
        const flowTab = await findActiveFlowTab();
        if (!flowTab) return { ok: true, flowTab: null };
        return {
          ok: true,
          flowTab: {
            id: flowTab.id,
            url: flowTab.url,
            title: flowTab.title,
            projectId: extractProjectIdFromUrl(flowTab.url)
          }
        };
      }

      case MSG.UPDATE_SETTINGS: {
        const updated = await writeSettings(message.settings || {});
        return { ok: true, settings: updated };
      }

      case MSG.SET_QUEUE_ITEMS: {
        const queue = await readQueueState();
        queue.items = (Array.isArray(message.items) ? message.items : []).map((it, idx) => ({
          ...it,
          index: idx + 1
        }));
        await writeQueueState(queue);
        return { ok: true, queue };
      }

      case MSG.ADD_QUEUE_ITEMS: {
        const queue = await readQueueState();
        const incoming = Array.isArray(message.items) ? message.items : [];
        const startIdx = queue.items.length;
        const normalized = incoming.map((it, idx) => ({
          id: it.id || `q_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          index: startIdx + idx + 1,
          wave: it.wave || '',
          label: it.label || `Prompt ${startIdx + idx + 1}`,
          prompt: String(it.prompt || '').trim(),
          aliases: Array.isArray(it.aliases) ? it.aliases : [],
          assetHashes: Array.isArray(it.assetHashes) ? it.assetHashes : [],
          status: ITEM_STATUS.PENDING,
          outputUrls: [],
          downloads: [],
          error: '',
          createdAt: Date.now()
        }));
        queue.items.push(...normalized);
        await writeQueueState(queue);
        return { ok: true, queue };
      }

      case MSG.UPDATE_QUEUE_ITEM: {
        const queue = await updateItemInStorage(message.id, message.patch || {});
        return { ok: true, queue };
      }

      case MSG.REMOVE_QUEUE_ITEM: {
        const queue = await readQueueState();
        queue.items = queue.items
          .filter((it) => it.id !== message.id)
          .map((it, idx) => ({ ...it, index: idx + 1 }));
        await writeQueueState(queue);
        return { ok: true, queue };
      }

      case MSG.CLEAR_QUEUE: {
        const queue = await readQueueState();
        queue.status = RUNNER_STATUS.IDLE;
        queue.currentItemId = null;
        queue.items = [];
        await writeQueueState(queue);
        return { ok: true, queue };
      }

      case MSG.START_QUEUE: {
        const queue = await readQueueState();
        queue.status = RUNNER_STATUS.RUNNING;
        await writeQueueState(queue);
        await appendLog('info', 'Started batch queue.');
        runQueueLoop().catch(() => {});
        return { ok: true, queue };
      }

      case MSG.PAUSE_QUEUE: {
        const queue = await readQueueState();
        queue.status = RUNNER_STATUS.PAUSED;
        await writeQueueState(queue);
        await appendLog('info', 'Paused batch queue.');
        return { ok: true, queue };
      }

      case MSG.STOP_QUEUE: {
        const queue = await readQueueState();
        queue.status = RUNNER_STATUS.IDLE;
        queue.currentItemId = null;
        queue.items = queue.items.map((it) =>
          it.status === ITEM_STATUS.UPLOADING || it.status === ITEM_STATUS.QUEUED
            ? { ...it, status: ITEM_STATUS.PENDING }
            : it
        );
        await writeQueueState(queue);
        await appendLog('info', 'Stopped batch queue.');
        return { ok: true, queue };
      }

      case MSG.RETRY_FAILED: {
        const queue = await readQueueState();
        let retried = 0;
        queue.items = queue.items.map((it) => {
          if (it.status === ITEM_STATUS.ERROR) {
            retried += 1;
            return { ...it, status: ITEM_STATUS.PENDING, error: '' };
          }
          return it;
        });
        if (retried > 0 && message.autoStart) {
          queue.status = RUNNER_STATUS.RUNNING;
        }
        await writeQueueState(queue);
        await appendLog('info', `Queued ${retried} failed item(s) for retry.`);
        if (retried > 0 && message.autoStart) {
          runQueueLoop().catch(() => {});
        }
        return { ok: true, retried, queue };
      }

      case MSG.UPLOAD_PENDING_FILES: {
        return uploadAllPendingFiles();
      }

      case MSG.UPLOAD_SINGLE_FILE: {
        const tab = await findActiveFlowTab();
        if (!tab?.id) throw new Error('No open Google Flow tab found.');
        const info = await ensureContentScriptReady(tab.id);
        const projectId = info.projectId || extractProjectIdFromUrl(tab.url);
        const settings = await readSettings();
        const library = await readUploadLibrary();
        const record = library.records.find((r) => r.hash === message.hash);
        if (!record) throw new Error('Upload record not found.');
        const result = await uploadRecordToProject(tab.id, projectId, record, settings);
        broadcastStateChange();
        return { ok: true, ...result };
      }

      case MSG.CLEAR_LOG: {
        await chrome.storage.local.set({ [STORAGE_KEYS.ACTIVITY_LOG]: [] });
        broadcastStateChange();
        return { ok: true };
      }

      // Content script -> Background helpers
      case MSG.BG_ARM_FILE_INTERCEPTOR: {
        const tabId = sender?.tab?.id;
        if (!tabId) throw new Error('Missing sender tabId for file interceptor.');
        await armFileInputInterceptorOnTab(tabId);
        return { ok: true };
      }

      case MSG.BG_TRUSTED_CLICK: {
        const tabId = sender?.tab?.id;
        if (!tabId) throw new Error('Missing sender tabId for trusted click.');
        return performTrustedClick(tabId, message.x, message.y);
      }

      case MSG.BG_LOG: {
        await appendLog(message.level || 'info', message.message || '');
        return { ok: true };
      }

      default:
        return { ok: false, error: `Unknown message type: ${message.type}` };
    }
  };

  handle()
    .then((res) => sendResponse(res))
    .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
  return true;
});
