/**
 * Shared constants, message types, storage keys, and defaults
 * for Flow Batch Automator (Manifest V3).
 */

export const STORAGE_KEYS = Object.freeze({
  UPLOAD_LIBRARY: 'fba_upload_library_v1',
  QUEUE_STATE: 'fba_queue_state_v1',
  SETTINGS: 'fba_settings_v1',
  ACTIVITY_LOG: 'fba_activity_log_v1'
});

export const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB per file

export const ALLOWED_MIME_TYPES = Object.freeze({
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp'
});

export const ALLOWED_EXTENSIONS = Object.freeze(['png', 'jpg', 'jpeg', 'webp']);

export const FILE_ACCEPT = '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp';

export const ITEM_STATUS = Object.freeze({
  PENDING: 'pending',
  UPLOADING: 'uploading',
  QUEUED: 'queued',
  DONE: 'done',
  ERROR: 'error'
});

export const RUNNER_STATUS = Object.freeze({
  IDLE: 'idle',
  RUNNING: 'running',
  PAUSED: 'paused',
  STOPPING: 'stopping'
});

export const DEFAULT_BATCH_SETTINGS = Object.freeze({
  mode: 'Image',            // 'Image' | 'Video'
  model: 'Imagen 4',        // e.g. 'Imagen 4', 'Nano Banana Pro', 'Veo 3.1 - Fast', 'Veo 3.1 - Quality'
  aspectRatio: '16:9',      // '16:9' | '9:16' | '1:1'
  outputCount: 1,           // 1..4
  pacingDelayMs: 3500,      // delay between queued prompts
  hideUploadVeil: true,     // apply .cdk-overlay-container { opacity: 0 !important } during upload
  renameInFlow: true,       // rename uploaded asset in Flow to match alias
  autoDownload: true,       // auto-download finished outputs via chrome.downloads
  downloadSubfolder: 'FlowBatchAutomator'
});

export const MSG = Object.freeze({
  // Sidepanel -> Background
  GET_STATE: 'FBA_GET_STATE',
  UPDATE_SETTINGS: 'FBA_UPDATE_SETTINGS',
  SET_QUEUE_ITEMS: 'FBA_SET_QUEUE_ITEMS',
  ADD_QUEUE_ITEMS: 'FBA_ADD_QUEUE_ITEMS',
  UPDATE_QUEUE_ITEM: 'FBA_UPDATE_QUEUE_ITEM',
  REMOVE_QUEUE_ITEM: 'FBA_REMOVE_QUEUE_ITEM',
  CLEAR_QUEUE: 'FBA_CLEAR_QUEUE',
  START_QUEUE: 'FBA_START_QUEUE',
  PAUSE_QUEUE: 'FBA_PAUSE_QUEUE',
  STOP_QUEUE: 'FBA_STOP_QUEUE',
  RETRY_FAILED: 'FBA_RETRY_FAILED',
  UPLOAD_PENDING_FILES: 'FBA_UPLOAD_PENDING_FILES',
  UPLOAD_SINGLE_FILE: 'FBA_UPLOAD_SINGLE_FILE',
  GET_ACTIVE_FLOW_TAB: 'FBA_GET_ACTIVE_FLOW_TAB',
  CLEAR_LOG: 'FBA_CLEAR_LOG',

  // Background -> Content Script
  CS_PING: 'FBA_CS_PING',
  CS_GET_PROJECT_INFO: 'FBA_CS_GET_PROJECT_INFO',
  CS_UPLOAD_FILE: 'FBA_CS_UPLOAD_FILE',
  CS_RUN_PROMPT: 'FBA_CS_RUN_PROMPT',

  // Content Script -> Background
  BG_ARM_FILE_INTERCEPTOR: 'FBA_BG_ARM_FILE_INTERCEPTOR',
  BG_TRUSTED_CLICK: 'FBA_BG_TRUSTED_CLICK',
  BG_LOG: 'FBA_BG_LOG',

  // Background -> Sidepanel (Broadcast)
  STATE_CHANGED: 'FBA_STATE_CHANGED',

  // Background -> Offscreen
  OFFSCREEN_CREATE_BLOB_URL: 'FBA_OFFSCREEN_CREATE_BLOB_URL'
});

export const FLOW_URL_PATTERNS = [
  '*://flow.google/*',
  '*://flow.google.com/*'
];

export const ALARM_NAMES = Object.freeze({
  RUNNER_KEEPALIVE: 'fba_runner_keepalive'
});
