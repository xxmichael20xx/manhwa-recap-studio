/**
 * Side Panel UI Controller (ES6 Module).
 * Manages Batch File Dropzone/Folder Picker, SHA-256 deduplication,
 * Batch Prompt Queue with @Alias chip binding, settings sync, and transport controls.
 */

import { MSG, ITEM_STATUS, RUNNER_STATUS } from '../shared/constants.js';
import {
  sha256Hex,
  validateLocalFile,
  upsertLocalFileRecord,
  renameUploadAlias,
  removeUploadRecord,
  writeUploadLibrary,
  getPlacementForProject
} from '../shared/upload-store.js';
import { putFileBlob, deleteFileBlob, clearAllFileBlobs } from '../shared/file-blob-db.js';
import { parseMultilinePrompts, parseMarkdownWaves, parseJsonWaves } from './parsers.js';

let appState = {
  queue: { status: RUNNER_STATUS.IDLE, items: [] },
  settings: {},
  library: { version: 1, records: [] },
  log: [],
  flowTab: null
};

// DOM references
const el = {
  flowTabStatus: document.getElementById('flowTabStatus'),
  refreshTabBtn: document.getElementById('refreshTabBtn'),
  queueCountBadge: document.getElementById('queueCountBadge'),
  uploadCountBadge: document.getElementById('uploadCountBadge'),
  logCountBadge: document.getElementById('logCountBadge'),

  // Settings
  toggleAdvancedBtn: document.getElementById('toggleAdvancedBtn'),
  advancedSettings: document.getElementById('advancedSettings'),
  settingMode: document.getElementById('settingMode'),
  settingAspectRatio: document.getElementById('settingAspectRatio'),
  settingModel: document.getElementById('settingModel'),
  settingOutputCount: document.getElementById('settingOutputCount'),
  settingPacingMs: document.getElementById('settingPacingMs'),
  settingSubfolder: document.getElementById('settingSubfolder'),
  settingHideVeil: document.getElementById('settingHideVeil'),
  settingRenameInFlow: document.getElementById('settingRenameInFlow'),
  settingAutoDownload: document.getElementById('settingAutoDownload'),

  // Prompt Queue
  promptTextarea: document.getElementById('promptTextarea'),
  waveNameInput: document.getElementById('waveNameInput'),
  addPromptsBtn: document.getElementById('addPromptsBtn'),
  importWaveBtn: document.getElementById('importWaveBtn'),
  importWaveInput: document.getElementById('importWaveInput'),
  clearQueueBtn: document.getElementById('clearQueueBtn'),
  queueProgressText: document.getElementById('queueProgressText'),
  queueProgressBar: document.getElementById('queueProgressBar'),
  queueList: document.getElementById('queueList'),

  // Uploads
  fileDropzone: document.getElementById('fileDropzone'),
  pickFilesBtn: document.getElementById('pickFilesBtn'),
  pickFolderBtn: document.getElementById('pickFolderBtn'),
  filePickerInput: document.getElementById('filePickerInput'),
  folderPickerInput: document.getElementById('folderPickerInput'),
  uploadPendingBtn: document.getElementById('uploadPendingBtn'),
  clearLibraryBtn: document.getElementById('clearLibraryBtn'),
  uploadFeedback: document.getElementById('uploadFeedback'),
  libraryProjectHint: document.getElementById('libraryProjectHint'),
  uploadList: document.getElementById('uploadList'),

  // Log
  clearLogBtn: document.getElementById('clearLogBtn'),
  logList: document.getElementById('logList'),

  // Transport
  runBtn: document.getElementById('runBtn'),
  pauseBtn: document.getElementById('pauseBtn'),
  stopBtn: document.getElementById('stopBtn'),
  retryFailedBtn: document.getElementById('retryFailedBtn')
};

// ---------------------------------------------------------------------------
// Initialization & State Sync
// ---------------------------------------------------------------------------

async function loadState() {
  const res = await chrome.runtime.sendMessage({ type: MSG.GET_STATE });
  if (res?.ok) {
    appState = res;
    renderAll();
  }
}

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === MSG.STATE_CHANGED) {
    loadState().catch(() => {});
  }
});

// Tab switching
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `tab-${target}`);
    });
  });
});

el.refreshTabBtn.addEventListener('click', () => loadState());
el.toggleAdvancedBtn.addEventListener('click', () => {
  el.advancedSettings.classList.toggle('hidden');
});

// ---------------------------------------------------------------------------
// Settings Handlers
// ---------------------------------------------------------------------------

function bindSettingsInputs() {
  const save = () => {
    chrome.runtime.sendMessage({
      type: MSG.UPDATE_SETTINGS,
      settings: {
        mode: el.settingMode.value,
        aspectRatio: el.settingAspectRatio.value,
        model: el.settingModel.value.trim(),
        outputCount: Number(el.settingOutputCount.value) || 1,
        pacingDelayMs: Math.max(500, Number(el.settingPacingMs.value) || 3500),
        downloadSubfolder: el.settingSubfolder.value.trim() || 'FlowBatchAutomator',
        hideUploadVeil: el.settingHideVeil.checked,
        renameInFlow: el.settingRenameInFlow.checked,
        autoDownload: el.settingAutoDownload.checked
      }
    });
  };

  [
    el.settingMode,
    el.settingAspectRatio,
    el.settingModel,
    el.settingOutputCount,
    el.settingPacingMs,
    el.settingSubfolder,
    el.settingHideVeil,
    el.settingRenameInFlow,
    el.settingAutoDownload
  ].forEach((input) => input.addEventListener('change', save));
}

// ---------------------------------------------------------------------------
// Local File Ingestion, Thumbnailing & SHA-256 Deduplication
// ---------------------------------------------------------------------------

async function createThumbnailDataUrl(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 96;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      } catch {
        resolve('');
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve('');
    };
    img.src = url;
  });
}

function showUploadFeedback(text) {
  el.uploadFeedback.textContent = text;
  el.uploadFeedback.classList.remove('hidden');
}

async function ingestLocalFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;

  let added = 0;
  let deduped = 0;
  const rejected = [];

  showUploadFeedback(`Hashing ${files.length} file(s) with SHA-256...`);

  for (const file of files) {
    const check = validateLocalFile({ mime: file.type, name: file.name, size: file.size });
    if (!check.ok) {
      rejected.push(`${file.name}: ${check.error}`);
      continue;
    }

    const buffer = await file.arrayBuffer();
    const hash = await sha256Hex(buffer);
    const thumb = await createThumbnailDataUrl(file);

    await putFileBlob(hash, buffer, check.mime, file.name);
    const res = await upsertLocalFileRecord({
      hash,
      fileName: file.name,
      mime: check.mime,
      size: file.size,
      thumb
    });

    if (res.deduplicated) deduped += 1;
    else added += 1;
  }

  const parts = [];
  if (added) parts.push(`Added ${added}`);
  if (deduped) parts.push(`Deduplicated ${deduped}`);
  if (rejected.length) parts.push(`Skipped ${rejected.length} (${rejected[0]})`);
  showUploadFeedback(parts.join(' • ') || 'No valid image files found.');

  await loadState();
}

el.pickFilesBtn.addEventListener('click', () => el.filePickerInput.click());
el.pickFolderBtn.addEventListener('click', () => el.folderPickerInput.click());
el.filePickerInput.addEventListener('change', (e) => {
  ingestLocalFiles(e.target.files);
  e.target.value = '';
});
el.folderPickerInput.addEventListener('change', (e) => {
  ingestLocalFiles(e.target.files);
  e.target.value = '';
});

el.fileDropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  el.fileDropzone.classList.add('dragover');
});
el.fileDropzone.addEventListener('dragleave', () => {
  el.fileDropzone.classList.remove('dragover');
});
el.fileDropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  el.fileDropzone.classList.remove('dragover');
  if (e.dataTransfer?.files?.length) {
    ingestLocalFiles(e.dataTransfer.files);
  }
});

el.uploadPendingBtn.addEventListener('click', async () => {
  el.uploadPendingBtn.disabled = true;
  showUploadFeedback('Uploading un-cached files to active Flow project...');
  try {
    const res = await chrome.runtime.sendMessage({ type: MSG.UPLOAD_PENDING_FILES });
    if (res?.ok) {
      showUploadFeedback(
        `Done: ${res.uploadedCount} uploaded, ${res.skippedCount} skipped (already cached in project).`
      );
    } else {
      showUploadFeedback(`Upload finished with issues: ${res?.error || res?.errors?.[0]?.error || 'Check log'}`);
    }
  } finally {
    el.uploadPendingBtn.disabled = false;
    await loadState();
  }
});

el.clearLibraryBtn.addEventListener('click', async () => {
  await writeUploadLibrary({ version: 1, records: [] });
  await clearAllFileBlobs();
  showUploadFeedback('Cleared local upload library and binary cache.');
  await loadState();
});

// ---------------------------------------------------------------------------
// Prompt Queue Actions & Wave Importer
// ---------------------------------------------------------------------------

el.addPromptsBtn.addEventListener('click', async () => {
  const raw = el.promptTextarea.value.trim();
  if (!raw) return;
  const items = parseMultilinePrompts(raw, el.waveNameInput.value.trim());
  if (!items.length) return;

  await chrome.runtime.sendMessage({ type: MSG.ADD_QUEUE_ITEMS, items });
  el.promptTextarea.value = '';
  await loadState();
});

el.importWaveBtn.addEventListener('click', () => el.importWaveInput.click());
el.importWaveInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;

  try {
    const text = await file.text();
    let items = [];
    if (/\.json$/i.test(file.name)) {
      items = parseJsonWaves(text);
    } else if (/\.md$/i.test(file.name) || /\.markdown$/i.test(file.name)) {
      items = parseMarkdownWaves(text);
    } else {
      items = parseMultilinePrompts(text, file.name.replace(/\.[^.]+$/, ''));
    }

    if (!items.length) {
      alert(`No prompts were parsed from "${file.name}".`);
      return;
    }
    await chrome.runtime.sendMessage({ type: MSG.ADD_QUEUE_ITEMS, items });
    await loadState();
  } catch (err) {
    alert(`Failed to import "${file.name}": ${err?.message || err}`);
  }
});

el.clearQueueBtn.addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: MSG.CLEAR_QUEUE });
  await loadState();
});

el.clearLogBtn.addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: MSG.CLEAR_LOG });
  await loadState();
});

// Transport controls
el.runBtn.addEventListener('click', () => chrome.runtime.sendMessage({ type: MSG.START_QUEUE }));
el.pauseBtn.addEventListener('click', () => chrome.runtime.sendMessage({ type: MSG.PAUSE_QUEUE }));
el.stopBtn.addEventListener('click', () => chrome.runtime.sendMessage({ type: MSG.STOP_QUEUE }));
el.retryFailedBtn.addEventListener('click', () =>
  chrome.runtime.sendMessage({ type: MSG.RETRY_FAILED, autoStart: true })
);

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function renderAll() {
  renderHeader();
  renderSettings();
  renderQueue();
  renderUploads();
  renderLog();
  renderTransport();
}

function renderHeader() {
  const tab = appState.flowTab;
  if (tab) {
    el.flowTabStatus.textContent = `Connected • Project: ${tab.projectId}`;
    el.flowTabStatus.className = 'tab-status connected';
  } else {
    el.flowTabStatus.textContent = 'Open flow.google or flow.google.com to run';
    el.flowTabStatus.className = 'tab-status disconnected';
  }

  el.queueCountBadge.textContent = String(appState.queue?.items?.length || 0);
  el.uploadCountBadge.textContent = String(appState.library?.records?.length || 0);
  el.logCountBadge.textContent = String(appState.log?.length || 0);
}

function renderSettings() {
  const s = appState.settings || {};
  if (s.mode) el.settingMode.value = s.mode;
  if (s.aspectRatio) el.settingAspectRatio.value = s.aspectRatio;
  if (s.model != null && document.activeElement !== el.settingModel) el.settingModel.value = s.model;
  if (s.outputCount) el.settingOutputCount.value = String(s.outputCount);
  if (s.pacingDelayMs != null && document.activeElement !== el.settingPacingMs) {
    el.settingPacingMs.value = String(s.pacingDelayMs);
  }
  if (s.downloadSubfolder != null && document.activeElement !== el.settingSubfolder) {
    el.settingSubfolder.value = s.downloadSubfolder;
  }
  el.settingHideVeil.checked = Boolean(s.hideUploadVeil);
  el.settingRenameInFlow.checked = Boolean(s.renameInFlow);
  el.settingAutoDownload.checked = Boolean(s.autoDownload);
}

function renderQueue() {
  const items = appState.queue?.items || [];
  const libraryRecords = appState.library?.records || [];
  const aliasSet = new Set(libraryRecords.map((r) => r.alias.toLowerCase()));

  const doneCount = items.filter((i) => i.status === ITEM_STATUS.DONE).length;
  const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;
  el.queueProgressText.textContent = items.length ? `(${doneCount}/${items.length})` : '';
  el.queueProgressBar.style.width = `${pct}%`;

  if (!items.length) {
    el.queueList.innerHTML = '<div class="empty-state">No prompts queued. Paste prompts above or import a .md / .json wave file.</div>';
    return;
  }

  el.queueList.innerHTML = '';
  for (const item of items) {
    const card = document.createElement('div');
    card.className = 'queue-item';

    const top = document.createElement('div');
    top.className = 'queue-item-top';

    const title = document.createElement('div');
    title.className = 'queue-item-title';
    title.textContent = `#${item.index} ${item.label || ''}`;
    if (item.wave) {
      const waveSpan = document.createElement('span');
      waveSpan.className = 'wave-tag';
      waveSpan.textContent = item.wave;
      title.appendChild(waveSpan);
    }

    const rightControls = document.createElement('div');
    rightControls.style.display = 'flex';
    rightControls.style.alignItems = 'center';
    rightControls.style.gap = '6px';

    const pill = document.createElement('span');
    pill.className = `status-pill status-${item.status || ITEM_STATUS.PENDING}`;
    pill.textContent = item.status || ITEM_STATUS.PENDING;

    const delBtn = document.createElement('button');
    delBtn.className = 'text-btn danger';
    delBtn.textContent = '×';
    delBtn.title = 'Remove item';
    delBtn.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: MSG.REMOVE_QUEUE_ITEM, id: item.id });
    });

    rightControls.append(pill, delBtn);
    top.append(title, rightControls);

    const preview = document.createElement('div');
    preview.className = 'queue-prompt-preview';
    preview.textContent = item.prompt;

    const chipRow = document.createElement('div');
    chipRow.className = 'chip-row';

    // @Alias chips parsed from prompt text
    for (const alias of item.aliases || []) {
      const chip = document.createElement('span');
      const exists = aliasSet.has(alias.toLowerCase());
      chip.className = `alias-chip${exists ? '' : ' missing'}`;
      chip.textContent = `@${alias}${exists ? '' : ' (missing)'}`;
      chipRow.appendChild(chip);
    }

    // Manually bound library assets
    for (const hash of item.assetHashes || []) {
      const rec = libraryRecords.find((r) => r.hash === hash);
      if (!rec) continue;
      const chip = document.createElement('span');
      chip.className = 'alias-chip';
      chip.textContent = `+ @${rec.alias} ×`;
      chip.style.cursor = 'pointer';
      chip.title = 'Click to detach asset';
      chip.addEventListener('click', () => {
        const nextHashes = (item.assetHashes || []).filter((h) => h !== hash);
        chrome.runtime.sendMessage({
          type: MSG.UPDATE_QUEUE_ITEM,
          id: item.id,
          patch: { assetHashes: nextHashes }
        });
      });
      chipRow.appendChild(chip);
    }

    // Quick attach dropdown if library has assets
    if (libraryRecords.length) {
      const select = document.createElement('select');
      select.className = 'attach-select';
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = '+ Bind asset';
      select.appendChild(placeholder);

      for (const rec of libraryRecords) {
        const opt = document.createElement('option');
        opt.value = rec.hash;
        opt.textContent = `@${rec.alias}`;
        select.appendChild(opt);
      }

      select.addEventListener('change', () => {
        const chosen = select.value;
        if (!chosen) return;
        const nextHashes = Array.from(new Set([...(item.assetHashes || []), chosen]));
        chrome.runtime.sendMessage({
          type: MSG.UPDATE_QUEUE_ITEM,
          id: item.id,
          patch: { assetHashes: nextHashes }
        });
      });
      chipRow.appendChild(select);
    }

    card.append(top, preview, chipRow);

    if (item.error) {
      const errEl = document.createElement('div');
      errEl.className = 'error-line';
      errEl.textContent = item.error;
      card.appendChild(errEl);
    }

    el.queueList.appendChild(card);
  }
}

function renderUploads() {
  const records = appState.library?.records || [];
  const projectId = appState.flowTab?.projectId || 'default';
  el.libraryProjectHint.textContent = `(Project: ${projectId})`;

  if (!records.length) {
    el.uploadList.innerHTML = '<div class="empty-state">No local files added yet. Drop images above to build your SHA-256 cached library.</div>';
    return;
  }

  el.uploadList.innerHTML = '';
  for (const rec of records) {
    const placement = getPlacementForProject(rec, projectId);
    const row = document.createElement('div');
    row.className = 'upload-row';

    const img = document.createElement('img');
    img.className = 'upload-thumb';
    img.src = rec.thumb || placement?.src || '../assets/icon48.png';
    img.alt = rec.alias;

    const meta = document.createElement('div');
    meta.className = 'upload-meta';

    const aliasInput = document.createElement('input');
    aliasInput.type = 'text';
    aliasInput.className = 'alias-edit-input';
    aliasInput.value = rec.alias;
    aliasInput.title = 'Edit @Alias (used in prompts)';
    aliasInput.addEventListener('change', async () => {
      const res = await renameUploadAlias(rec.hash, aliasInput.value);
      if (!res.ok) {
        showUploadFeedback(res.error);
        aliasInput.value = rec.alias;
      } else {
        showUploadFeedback(`Renamed alias to @${res.record.alias}`);
        await loadState();
      }
    });

    const sub = document.createElement('div');
    sub.className = 'upload-sub';
    sub.textContent = `${rec.fileName} • ${(rec.size / 1024).toFixed(0)} KB • ${rec.hash.slice(0, 8)}`;

    meta.append(aliasInput, sub);

    const actions = document.createElement('div');
    actions.className = 'upload-actions';

    const statusPill = document.createElement('span');
    statusPill.className = `status-pill ${placement ? 'status-done' : 'status-pending'}`;
    statusPill.textContent = placement ? 'Cached' : 'Pending';

    const btnRow = document.createElement('div');
    btnRow.style.display = 'flex';
    btnRow.style.gap = '6px';

    if (!placement) {
      const upBtn = document.createElement('button');
      upBtn.className = 'text-btn';
      upBtn.textContent = 'Upload';
      upBtn.addEventListener('click', async () => {
        upBtn.disabled = true;
        showUploadFeedback(`Uploading @${rec.alias}...`);
        const res = await chrome.runtime.sendMessage({ type: MSG.UPLOAD_SINGLE_FILE, hash: rec.hash });
        showUploadFeedback(res?.ok ? `Uploaded @${rec.alias}` : `Failed: ${res?.error}`);
        await loadState();
      });
      btnRow.appendChild(upBtn);
    }

    const rmBtn = document.createElement('button');
    rmBtn.className = 'text-btn danger';
    rmBtn.textContent = 'Remove';
    rmBtn.addEventListener('click', async () => {
      await removeUploadRecord(rec.hash);
      await deleteFileBlob(rec.hash);
      await loadState();
    });
    btnRow.appendChild(rmBtn);

    actions.append(statusPill, btnRow);
    row.append(img, meta, actions);
    el.uploadList.appendChild(row);
  }
}

function renderLog() {
  const entries = appState.log || [];
  if (!entries.length) {
    el.logList.innerHTML = '<div class="empty-state">No activity yet.</div>';
    return;
  }

  el.logList.innerHTML = '';
  for (const entry of entries) {
    const div = document.createElement('div');
    div.className = `log-entry ${entry.level || 'info'}`;
    const time = new Date(entry.at).toLocaleTimeString([], { hour12: false });
    div.innerHTML = `<span class="log-time">[${time}]</span>`;
    div.appendChild(document.createTextNode(entry.message));
    el.logList.appendChild(div);
  }
}

function renderTransport() {
  const status = appState.queue?.status || RUNNER_STATUS.IDLE;
  const items = appState.queue?.items || [];
  const hasPending = items.some((i) => i.status === ITEM_STATUS.PENDING);
  const hasFailed = items.some((i) => i.status === ITEM_STATUS.ERROR);
  const isRunning = status === RUNNER_STATUS.RUNNING;

  el.runBtn.disabled = isRunning || !hasPending;
  el.runBtn.textContent = status === RUNNER_STATUS.PAUSED ? '▶ Resume' : '▶ Run';
  el.pauseBtn.disabled = !isRunning;
  el.stopBtn.disabled = status === RUNNER_STATUS.IDLE;
  el.retryFailedBtn.disabled = isRunning || !hasFailed;
}

bindSettingsInputs();
loadState();
